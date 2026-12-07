<?php

namespace Tests\Feature;

use App\Models\Payment;
use App\Models\User;
use App\Services\SubscriptionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PaymentCancellationTest extends TestCase
{
    use RefreshDatabase;

    private function makeAccount(string $role = User::ROLE_USER): User
    {
        return User::factory()->create([
            'role' => $role,
            'subscription_plan' => User::SUBSCRIPTION_FREE,
            'subscription_status' => User::SUBSCRIPTION_STATUS_NONE,
            'subscription_source' => 'none',
            'vehicle_limit' => User::VEHICLE_LIMIT_FREE,
            'is_active' => true,
        ]);
    }

    private function createPendingPayment(User $user): Payment
    {
        return Payment::create([
            'user_id' => $user->id,
            'plan' => User::SUBSCRIPTION_PREMIUM,
            'billing_cycle' => User::SUBSCRIPTION_CYCLE_MONTHLY,
            'amount' => Payment::PRICE_MONTHLY,
            'payment_method' => 'gcash',
            'reference_number' => 'VC-TEST-' . uniqid(),
            'status' => Payment::STATUS_PENDING,
            'refund_status' => Payment::REFUND_NOT_APPLICABLE,
            'submitted_at' => now(),
        ]);
    }

    public function test_authenticated_user_can_request_cancellation_on_own_pending_payment(): void
    {
        Notification::fake();
        Event::fake();

        $user = $this->makeAccount();
        $payment = $this->createPendingPayment($user);

        Sanctum::actingAs($user);

        $response = $this->postJson("/api/subscription/payments/{$payment->id}/cancel", [
            'reason' => 'Submitted the wrong payment method by mistake',
        ]);

        $response->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('payment.cancellation_status', Payment::CANCEL_REQUESTED);

        $this->assertDatabaseHas('payments', [
            'id' => $payment->id,
            'cancellation_status' => Payment::CANCEL_REQUESTED,
            'cancellation_reason' => 'Submitted the wrong payment method by mistake',
        ]);
    }

    public function test_authenticated_user_can_request_cancellation_on_active_approved_subscription(): void
    {
        Notification::fake();
        Event::fake();

        $admin = $this->makeAccount(User::ROLE_ADMIN);
        $user = $this->makeAccount();
        $payment = $this->createPendingPayment($user);

        app(SubscriptionService::class)->approvePayment($payment, $admin);
        Sanctum::actingAs($user->fresh());

        $response = $this->postJson("/api/subscription/payments/{$payment->id}/cancel", [
            'reason' => 'Switching to another vehicle plan this month',
        ]);

        $response->assertOk()
            ->assertJsonPath('payment.cancellation_status', Payment::CANCEL_REQUESTED);

        $this->assertDatabaseHas('payments', [
            'id' => $payment->id,
            'status' => Payment::STATUS_APPROVED,
            'cancellation_status' => Payment::CANCEL_REQUESTED,
        ]);
    }

    public function test_cancellation_request_validates_reason_length(): void
    {
        $user = $this->makeAccount();
        $payment = $this->createPendingPayment($user);

        Sanctum::actingAs($user);

        $this->postJson("/api/subscription/payments/{$payment->id}/cancel", [
            'reason' => '',
        ])->assertStatus(422)->assertJsonValidationErrors('reason');

        $this->postJson("/api/subscription/payments/{$payment->id}/cancel", [
            'reason' => 'No',
        ])->assertStatus(422)->assertJsonValidationErrors('reason');
    }

    public function test_user_cannot_cancel_another_users_payment(): void
    {
        $owner = $this->makeAccount();
        $otherUser = $this->makeAccount();
        $payment = $this->createPendingPayment($owner);

        Sanctum::actingAs($otherUser);

        $this->postJson("/api/subscription/payments/{$payment->id}/cancel", [
            'reason' => 'Trying to cancel someone else payment',
        ])->assertStatus(422)->assertJsonValidationErrors('payment');

        $this->assertDatabaseHas('payments', [
            'id' => $payment->id,
            'cancellation_status' => null,
        ]);
    }

    public function test_admin_can_approve_cancellation_to_begin_refund_and_downgrade_active_user(): void
    {
        Notification::fake();
        Event::fake();

        $admin = $this->makeAccount(User::ROLE_ADMIN);
        $user = $this->makeAccount();
        $payment = $this->createPendingPayment($user);
        $service = app(SubscriptionService::class);

        $service->approvePayment($payment, $admin);
        $service->requestCancellation($user->fresh(), $payment->id, 'No longer need premium access');

        $this->actingAs($admin)
            ->post(route('admin.payments.cancellation.approve', $payment->id), [
                'admin_note' => 'Approved within cooling-off period',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('payments', [
            'id' => $payment->id,
            'status' => Payment::STATUS_REJECTED,
            'refund_status' => Payment::REFUND_PROCESSING,
            'cancellation_status' => Payment::CANCEL_APPROVED,
            'cancellation_admin_note' => 'Approved within cooling-off period',
            'cancellation_resolved_by' => $admin->id,
        ]);

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'subscription_plan' => User::SUBSCRIPTION_FREE,
            'subscription_status' => User::SUBSCRIPTION_STATUS_NONE,
            'subscription_source' => 'none',
            'vehicle_limit' => User::VEHICLE_LIMIT_FREE,
        ]);
    }

    public function test_admin_can_decline_cancellation_and_keep_subscription_active(): void
    {
        Notification::fake();
        Event::fake();

        $admin = $this->makeAccount(User::ROLE_ADMIN);
        $user = $this->makeAccount();
        $payment = $this->createPendingPayment($user);
        $service = app(SubscriptionService::class);

        $service->approvePayment($payment, $admin);
        $service->requestCancellation($user->fresh(), $payment->id, 'Changed my mind after full usage');

        $this->actingAs($admin)
            ->post(route('admin.payments.cancellation.decline', $payment->id), [
                'admin_note' => 'Outside refund window per policy',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('payments', [
            'id' => $payment->id,
            'status' => Payment::STATUS_APPROVED,
            'cancellation_status' => Payment::CANCEL_DECLINED,
            'cancellation_admin_note' => 'Outside refund window per policy',
            'cancellation_resolved_by' => $admin->id,
        ]);

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'subscription_plan' => User::SUBSCRIPTION_PREMIUM,
            'subscription_status' => User::SUBSCRIPTION_STATUS_ACTIVE,
            'vehicle_limit' => User::VEHICLE_LIMIT_PREMIUM,
        ]);
    }

    public function test_user_can_cancel_active_paid_subscription_via_cancel_endpoint(): void
    {
        Notification::fake();
        Event::fake();

        $admin = $this->makeAccount(User::ROLE_ADMIN);
        $user = $this->makeAccount();
        $payment = $this->createPendingPayment($user);

        app(SubscriptionService::class)->approvePayment($payment, $admin);
        Sanctum::actingAs($user->fresh());

        $response = $this->postJson('/api/subscription/cancel', [
            'reason' => 'Cancelling my active monthly subscription',
        ]);

        $response->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('cancelled_immediately', false)
            ->assertJsonPath('payment.cancellation_status', Payment::CANCEL_REQUESTED);
    }

    public function test_user_can_cancel_active_manual_premium_subscription_directly(): void
    {
        Notification::fake();
        Event::fake();

        $admin = $this->makeAccount(User::ROLE_ADMIN);
        $user = $this->makeAccount();

        app(SubscriptionService::class)->grantManualPremium($user, $admin, 'monthly', 'Promo grant');
        Sanctum::actingAs($user->fresh());

        $response = $this->postJson('/api/subscription/cancel', [
            'reason' => 'No longer need the promotional premium plan',
        ]);

        $response->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('cancelled_immediately', true);

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'subscription_plan' => User::SUBSCRIPTION_FREE,
            'subscription_status' => User::SUBSCRIPTION_STATUS_NONE,
            'vehicle_limit' => User::VEHICLE_LIMIT_FREE,
        ]);
    }
}
