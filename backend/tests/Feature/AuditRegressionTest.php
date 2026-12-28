<?php

namespace Tests\Feature;

use App\Models\Diagnostic;
use App\Models\MaintenanceRecord;
use App\Models\Payment;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleType;
use App\Services\AI\AIAssistantActionService;
use App\Services\AI\AIServiceClient;
use App\Services\AIDiagnosticCacheService;
use App\Services\SubscriptionService;
use Database\Seeders\AdminUserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Sanctum;
use Mockery;
use Tests\TestCase;

/** One test per bug found in the December 2026 audit. */
class AuditRegressionTest extends TestCase
{
    use RefreshDatabase;

    private function makeVehicle(User $user, string $brand = 'Toyota'): Vehicle
    {
        $type = VehicleType::firstOrCreate(['name' => 'Car']);

        return Vehicle::create([
            'user_id' => $user->id,
            'vehicle_type_id' => $type->id,
            'custom_brand' => $brand,
            'custom_model' => 'Test',
        ]);
    }

    private function makeDiagnostic(User $user, Vehicle $vehicle, string $severity = 'CRITICAL'): Diagnostic
    {
        return Diagnostic::create([
            'user_id' => $user->id,
            'vehicle_id' => $vehicle->id,
            'symptoms' => 'Brakes fail',
            'summary' => 'Brake failure',
            'severity' => $severity,
        ]);
    }

    private function makeTask(User $user, Vehicle $vehicle, ?int $diagnosticId, string $title): MaintenanceRecord
    {
        return MaintenanceRecord::create([
            'user_id' => $user->id,
            'vehicle_id' => $vehicle->id,
            'diagnostic_id' => $diagnosticId,
            'title' => $title,
            'status' => 'pending',
            'is_inspection' => true,
        ]);
    }

    public function test_limits_use_the_visitors_own_address_behind_render(): void
    {
        Route::get('/test-ip', fn () => request()->ip());
        $ip = fn (string $forwarded) => $this->withServerVariables(['REMOTE_ADDR' => '::1'])
            ->withHeaders(['X-Forwarded-For' => $forwarded])->get('/test-ip')->getContent();

        $this->assertSame('203.0.113.5', $ip('203.0.113.5, 172.70.1.1, 10.25.145.133'));
        $this->assertSame('203.0.113.5', $ip('203.0.113.5, 10.25.145.133'));
        // An address the visitor made up is ignored.
        $this->assertSame('203.0.113.5', $ip('9.9.9.9, 203.0.113.5, 172.70.1.1, 10.25.145.133'));
    }

    public function test_health_check_does_not_touch_the_database(): void
    {
        config(['cache.default' => 'database']);
        $queries = 0;
        DB::listen(function () use (&$queries) {
            $queries++;
        });

        $this->getJson('/api/health')->assertOk()->assertHeaderMissing('X-RateLimit-Limit');
        $this->assertSame(0, $queries);
    }

    public function test_repair_only_closes_tasks_from_the_same_diagnosis(): void
    {
        $user = User::factory()->create();
        $vehicle = $this->makeVehicle($user);
        $diagnostic = $this->makeDiagnostic($user, $vehicle);
        $linked = $this->makeTask($user, $vehicle, $diagnostic->id, 'Replace brake hose');
        $other = $this->makeTask($user, $vehicle, null, 'Inspect brake fluid leak with a mechanic');
        Sanctum::actingAs($user);

        $this->postJson('/api/repairs', ['vehicle_id' => $vehicle->id, 'title' => 'Replaced wiper blades with new ones'])->assertCreated();
        app(AIAssistantActionService::class)->recordRepairOutcome($user, ['vehicle_id' => $vehicle->id, 'title' => 'Topped up brake fluid with DOT 4']);
        $this->assertSame('pending', $linked->fresh()->status);
        $this->assertSame('pending', $other->fresh()->status);

        $this->postJson('/api/repairs', ['vehicle_id' => $vehicle->id, 'diagnostic_id' => $diagnostic->id, 'title' => 'New hose'])->assertCreated();
        $this->assertSame('completed', $linked->fresh()->status);
        $this->assertSame('pending', $other->fresh()->status);
    }

    public function test_a_user_cannot_repair_another_users_diagnosis(): void
    {
        [$owner, $stranger] = User::factory()->count(2)->create();
        $vehicle = $this->makeVehicle($owner);
        $diagnostic = $this->makeDiagnostic($owner, $vehicle);
        $service = app(AIAssistantActionService::class);
        $before = $service->calculateVehicleHealthScore($vehicle);

        $result = $service->recordRepairOutcome($stranger, [
            'vehicle_id' => $this->makeVehicle($stranger)->id,
            'diagnostic_id' => $diagnostic->id,
            'title' => 'Fixed',
        ]);

        $this->assertFalse($result['success']);
        $this->assertDatabaseCount('repair_records', 0);
        $this->assertSame($before, $service->calculateVehicleHealthScore($vehicle->fresh()));
    }

    public function test_personal_answers_are_never_shared_through_the_cache(): void
    {
        config(['services.gemini_cache.enabled' => true]);
        $answer = fn (string $name) => [
            'type' => 'diagnostic', 'status' => 'diagnosis_ready', 'summary' => "{$name}, your battery is weak.",
            'severity' => 'LOW', 'urgency' => 'soon', 'confidence' => 'HIGH', 'possible_causes' => [],
            'recommended_actions' => ['Test battery'], 'maintenance_tasks' => [], 'smart_recommendations' => [],
        ];
        $names = ['Alice', 'Bob'];
        $ai = Mockery::mock(AIServiceClient::class);
        $ai->shouldReceive('analyzeSymptoms')->twice()->andReturnUsing(function () use (&$names, $answer) {
            return $answer(array_shift($names));
        });
        $this->app->instance(AIServiceClient::class, $ai);

        foreach (['Alice', 'Bob'] as $name) {
            $user = User::factory()->create(['name' => $name]);
            $vehicle = $this->makeVehicle($user);
            $user->update(['active_vehicle_id' => $vehicle->id]);
            $this->app['auth']->forgetGuards();
            Sanctum::actingAs($user);
            $this->postJson('/api/diagnostics', ['vehicle_id' => $vehicle->id, 'symptoms' => 'weak battery on my car'])
                ->assertOk()->assertJsonPath('data.summary', "{$name}, your battery is weak.");
        }
        $this->assertDatabaseCount('ai_diagnosis_caches', 0);
    }

    public function test_cached_answer_is_not_reused_for_a_different_vehicle(): void
    {
        config(['services.gemini_cache.enabled' => true]);
        $cache = app(AIDiagnosticCacheService::class);
        $toyota = ['type' => 'Car', 'brand' => 'Toyota', 'model' => 'Vios', 'year' => '2018'];
        $cache->store($toyota, 'weak battery', ['type' => 'diagnostic', 'status' => 'diagnosis_ready', 'summary' => 'Weak battery']);

        $this->assertNotNull($cache->find($toyota, 'weak battery'));
        $this->assertNull($cache->find(['type' => 'Car', 'brand' => 'Ford', 'model' => 'Ranger', 'year' => '2020'], 'weak battery'));
    }

    public function test_cancelling_a_renewal_keeps_the_time_already_paid_for(): void
    {
        Notification::fake();
        Event::fake();
        Carbon::setTestNow('2026-01-15 10:00:00');
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $user = User::factory()->create();
        $service = app(SubscriptionService::class);
        $pay = function (string $reference) use ($user, $admin, $service) {
            $payment = Payment::create([
                'user_id' => $user->id, 'plan' => User::SUBSCRIPTION_PREMIUM, 'billing_cycle' => User::SUBSCRIPTION_CYCLE_YEARLY,
                'amount' => 1490, 'payment_method' => 'gcash', 'reference_number' => $reference,
                'status' => Payment::STATUS_PENDING, 'refund_status' => Payment::REFUND_NOT_APPLICABLE, 'submitted_at' => now(),
            ]);

            return $service->approvePayment($payment, $admin);
        };
        $cancel = function (Payment $payment) use ($user, $admin, $service) {
            $service->requestCancellation($user->fresh(), $payment->id, 'Not needed anymore');
            $service->resolveCancellation($payment->fresh(), $admin, true);
        };

        $first = $pay('VC-1');
        Carbon::setTestNow('2026-06-01 10:00:00');
        $renewal = $pay('VC-2');
        $this->assertSame('2028-01-15', $user->fresh()->subscription_expires_at->toDateString());

        $cancel($renewal);
        $user->refresh();
        $this->assertSame(User::SUBSCRIPTION_PREMIUM, $user->subscription_plan);
        $this->assertSame('2027-01-15', $user->subscription_expires_at->toDateString());
        $this->assertSame('2026-01-15', $user->subscription_started_at->toDateString());

        // Cancelling the period in use still ends Premium.
        $renewal->fresh()->update(['refund_status' => Payment::REFUND_REFUNDED]);
        $cancel($first);
        $this->assertSame(User::SUBSCRIPTION_FREE, $user->fresh()->subscription_plan);
        Carbon::setTestNow();
    }

    public function test_repeated_chat_messages_are_kept_and_resending_adds_nothing(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $send = fn (array $turns) => $this->postJson('/api/chat-sessions', [
            'id' => 'session_1',
            'messages' => array_map(fn ($t) => ['role' => $t[0], 'text' => $t[1]], $turns),
        ])->assertOk();
        $chat = [['user', 'Engine clicks'], ['assistant', 'When turning?'], ['user', 'Yes'], ['assistant', 'Is it loud?'], ['user', 'Yes']];

        $send(array_slice($chat, 0, 3));
        $send($chat);
        $send($chat);

        $this->assertSame(array_column($chat, 1), \App\Models\ChatSession::find('session_1')->messages->pluck('text')->all());
    }

    public function test_failed_admin_login_does_not_store_the_password(): void
    {
        $this->post('/admin/login', ['email' => 'admin@vehicare.local', 'password' => 'NearlyRight1!'])->assertRedirect();
        $this->assertSame(['email' => 'admin@vehicare.local'], session('_old_input'));
    }

    public function test_seeding_again_keeps_the_admin_password(): void
    {
        config(['app.admin_initial_password' => 'First-Password-1']);
        $this->seed(AdminUserSeeder::class);
        config(['app.admin_initial_password' => 'Second-Password-2']);
        $this->seed(AdminUserSeeder::class);

        $admin = User::where('email', User::protectedAdminEmail())->sole();
        $this->assertTrue(Hash::check('First-Password-1', $admin->password));
        $this->assertTrue($admin->isAdmin());
    }

    public function test_notifications_name_the_vehicle(): void
    {
        $user = User::factory()->create();
        $vehicle = $this->makeVehicle($user);
        $alert = new \App\Notifications\HighSeverityDiagnosticAlert($this->makeDiagnostic($user, $vehicle));
        $task = new \App\Notifications\MaintenanceRecommendationNotification($vehicle, 'Check brakes');

        $this->assertStringContainsString('check for Toyota was', $alert->toArray($user)['message']);
        $this->assertStringContainsString('recommended for Toyota Test:', $task->toArray($user)['message']);
    }

    /** TiDB refuses to UPDATE a whole-number column with a decimal, which left every Revy request "still processing". */
    public function test_finished_ai_requests_store_whole_milliseconds(): void
    {
        $user = User::factory()->create();
        foreach (['markAsSuccessful' => ['ok' => true], 'markAsFailed' => 'AI_SERVICE_BUSY'] as $method => $argument) {
            $log = \App\Models\AiUsageLog::create(['user_id' => $user->id, 'plan' => 'free', 'input_type' => 'text', 'status' => 'pending']);
            \Illuminate\Support\Facades\DB::enableQueryLog();
            app(\App\Services\AIUsageService::class)->{$method}($log->id, $argument);
            $update = collect(\Illuminate\Support\Facades\DB::getQueryLog())->last(fn ($q) => str_starts_with($q['query'], 'update'));
            \Illuminate\Support\Facades\DB::flushQueryLog();

            $this->assertStringContainsString('duration_ms', $update['query']);
            $this->assertEmpty(array_filter($update['bindings'], 'is_float'));
        }
    }

    /** A tapped suggestion used to answer only "Action executed successfully". */
    public function test_every_lookup_action_answers_in_words(): void
    {
        $user = User::factory()->create();
        $vehicle = $this->makeVehicle($user);
        $this->makeTask($user, $vehicle, null, 'Oil change')->update(['due_date' => now()->addDays(3)]);
        $this->makeDiagnostic($user, $vehicle);
        Sanctum::actingAs($user);

        foreach (preg_grep('/^(get|generate|calculate|rank|summarize)_/', AIAssistantActionService::ACTIONS) as $action) {
            $message = $this->postJson('/api/ai/actions/execute', ['action' => $action, 'parameters' => ['vehicle_id' => $vehicle->id]])
                ->assertOk()->json('message');
            $this->assertNotContains($message, ['Action executed successfully.', 'Done.', ''], $action);
            $this->assertDoesNotMatchRegularExpression('/[\x{1F000}-\x{1FAFF}\x{2600}-\x{27BF}]/u', $message, $action);
        }

        $upcoming = $this->postJson('/api/ai/actions/execute', ['action' => 'get_upcoming_maintenance'])->json('message');
        $this->assertStringContainsString('Oil change (due ' . now()->addDays(3)->format('M j, Y') . ')', $upcoming);
    }

    public function test_lookup_actions_answer_in_words_for_an_empty_garage(): void
    {
        $user = User::factory()->create();
        $this->makeVehicle($user);
        Sanctum::actingAs($user);

        foreach (preg_grep('/^(get|generate|calculate|rank|summarize)_/', AIAssistantActionService::ACTIONS) as $action) {
            $message = $this->postJson('/api/ai/actions/execute', ['action' => $action])->assertOk()->json('message');
            $this->assertNotContains($message, ['Action executed successfully.', 'Done.', ''], $action);
        }
    }

    public function test_revy_can_move_cancel_and_correct_a_task_by_name(): void
    {
        $user = User::factory()->create();
        $task = $this->makeTask($user, $this->makeVehicle($user), null, 'Oil change');
        $stranger = User::factory()->create();
        $theirs = $this->makeTask($stranger, $this->makeVehicle($stranger), null, 'Oil change');
        $revy = app(AIAssistantActionService::class);

        $this->assertSame("Moved 'Oil change' to Jan 8, 2027.", $revy->execute($user, 'update_maintenance_schedule', ['task_title' => 'oil change', 'due_date' => '2027-01-08'])['message']);
        $this->assertSame('2027-01-08', $task->fresh()->due_date->format('Y-m-d'));
        $this->assertFalse($revy->execute($user, 'update_maintenance_schedule', ['task_title' => 'oil change'])['success']);
        $this->assertSame("Updated 'Oil change'.", $revy->execute($user, 'update_maintenance_record', ['task_title' => 'Oil change', 'cost' => 500])['message']);
        $this->assertSame("Cancelled 'Oil change'.", $revy->execute($user, 'update_maintenance_schedule', ['task_title' => 'Oil change', 'status' => 'cancelled'])['message']);
        $this->assertFalse($revy->execute($user, 'update_maintenance_schedule', ['record_id' => $theirs->id, 'due_date' => '2027-01-08'])['success']);
        $this->assertNull($theirs->fresh()->due_date);
    }

    public function test_emojis_are_removed_from_revys_answers(): void
    {
        $user = User::factory()->create();
        $vehicle = $this->makeVehicle($user);
        Sanctum::actingAs($user);
        $client = Mockery::mock(AIServiceClient::class);
        $client->shouldReceive('analyzeSymptoms')->andReturn([
            'type' => 'conversation', 'status' => 'conversation', 'response' => '🚗 All good! ✅ Ride safe ⚠️',
            'suggested_actions' => [['label' => '📅 Schedule', 'kind' => 'prompt', 'prompt' => 'Schedule']],
        ]);
        $client->shouldIgnoreMissing();
        $this->app->instance(AIServiceClient::class, $client);

        $data = $this->postJson('/api/diagnostics', ['vehicle_id' => $vehicle->id, 'symptoms' => 'what oil should I use for my car', 'input_type' => 'text'])->assertOk()->json('data');

        $this->assertSame('All good! Ride safe ', $data['response']);
        $this->assertSame('Schedule', $data['suggested_actions'][0]['label']);
    }

    public function test_the_attention_answer_is_short_and_has_no_repeats(): void
    {
        $user = User::factory()->create();
        $vehicle = $this->makeVehicle($user);
        foreach (['A', 'B', 'C', 'D', 'Same issue', 'Same issue'] as $summary) {
            $this->makeDiagnostic($user, $vehicle)->update(['summary' => $summary, 'symptoms' => $summary]);
        }

        $message = app(AIAssistantActionService::class)->execute($user, 'calculate_vehicle_priority', ['vehicle_id' => $vehicle->id])['message'];

        $this->assertSame(1, substr_count($message, 'Same issue'));
        $this->assertSame(4, substr_count($message, '•'));
        $this->assertStringContainsString('more. Open Vehicle Health', $message);
    }

    public function test_one_problem_asked_many_times_lowers_the_score_once_and_stays_fixed(): void
    {
        $user = User::factory()->create();
        $vehicle = $this->makeVehicle($user);
        $user->update(['active_vehicle_id' => $vehicle->id]);
        $report = fn (string $symptoms, string $summary) => Diagnostic::create([
            'user_id' => $user->id, 'vehicle_id' => $vehicle->id, 'symptoms' => $symptoms, 'summary' => $summary,
            'severity' => 'MODERATE', 'confidence' => 80,
        ]);
        $score = fn () => app(\App\Services\VehicleHealthService::class)->forVehicle($vehicle)['score'];

        $report('my brakes squeal when I stop', 'Brake squeal, likely worn pads');
        $report('brakes squeaking', 'Squeaking brakes, likely worn or glazed pads');
        $last = $report('my brakes squeal when I stop', 'Worn brake pads are squealing');
        $this->assertSame(88, $score());

        $report('engine oil is leaking', 'Engine oil leak near the gasket');
        $this->assertSame(76, $score(), 'A different problem still counts');

        Sanctum::actingAs($user);
        $this->postJson("/api/diagnostics/{$last->id}/resolve")->assertOk();
        $this->assertSame(88, $score(), 'Fixing it closes the earlier reports too');

        $answer = app(AIAssistantActionService::class)->execute($user, 'calculate_vehicle_priority')['message'];
        $this->assertStringNotContainsStringIgnoringCase('squeal', $answer);
        $this->assertStringContainsString('oil leak', $answer);
    }

    public function test_a_checkup_without_faults_keeps_the_score(): void
    {
        $user = User::factory()->create();
        $vehicle = $this->makeVehicle($user);
        $score = fn () => app(\App\Services\VehicleHealthService::class)->forVehicle($vehicle)['score'];
        $checkup = $this->makeDiagnostic($user, $vehicle, 'LOW');
        $checkup->update(['summary' => 'Normal operation with no apparent faults', 'symptoms' => 'is my bike ok']);
        $this->assertSame(100, $score());

        $checkup->update(['severity' => 'HIGH']);
        $this->assertLessThan(100, $score(), 'A serious finding always counts');
    }

    public function test_front_and_rear_are_different_problems(): void
    {
        $same = fn ($a, $b) => \App\Services\VehicleHealthService::sameProblem(['summary' => $a], ['summary' => $b]);

        $this->assertFalse($same('Front brake pads worn', 'Rear brake pads worn'));
        $this->assertFalse($same('Engine makes a knocking noise', 'Engine makes a rattling noise'));
        $this->assertTrue($same('Brake squeal', 'Brakes squealing'));
    }

    public function test_a_task_due_today_is_not_overdue_yet(): void
    {
        $user = User::factory()->create();
        $vehicle = $this->makeVehicle($user);
        $user->update(['active_vehicle_id' => $vehicle->id]);
        $task = $this->makeTask($user, $vehicle, null, 'Oil change');
        $task->update(['due_date' => now()->startOfDay()]);
        $service = app(AIAssistantActionService::class);

        $this->assertCount(0, $service->getUpcomingMaintenance($user, [])['overdue_tasks']);
        $this->assertStringNotContainsString('Overdue', implode(' ', $service->calculateVehiclePriority($user)['reasons']));

        $task->update(['due_date' => now()->addDays(60)]);
        $this->assertStringNotContainsString('due soon', implode(' ', $service->calculateVehiclePriority($user)['reasons']));

        $task->update(['due_date' => now()->subDay()]);
        $this->assertCount(1, $service->getUpcomingMaintenance($user, [])['overdue_tasks']);
    }

    public function test_impossible_values_get_a_clear_message_instead_of_a_server_error(): void
    {
        $user = User::factory()->create();
        $vehicle = $this->makeVehicle($user);
        $user->update(['active_vehicle_id' => $vehicle->id]);
        Sanctum::actingAs($user);

        foreach ([['odometer' => 99999999999], ['cost' => 1e12], ['due_date' => '2045-01-01'], ['performed_at' => '2090-01-01'], ['description' => str_repeat('a', 6000)]] as $bad) {
            $this->postJson('/api/maintenance', ['vehicle_id' => $vehicle->id, 'title' => 'T'] + $bad)
                ->assertStatus(422)->assertJsonValidationErrors(array_keys($bad));
        }
        $this->postJson('/api/maintenance', ['vehicle_id' => $vehicle->id, 'title' => 'Done today', 'status' => 'completed', 'performed_at' => now()->toIso8601String()])->assertCreated();

        $act = fn (string $action, array $parameters) => $this->postJson('/api/ai/actions/execute', compact('action', 'parameters'));
        $act('log_maintenance_record', ['title' => 'T', 'cost' => 1e12])->assertStatus(422);
        $act('create_maintenance_task', ['title' => 'T', 'due_date' => '2090-01-01'])->assertStatus(422);
        $act('create_maintenance_task', ['title' => ['a' => 1]])->assertStatus(422);
        $act('reassess_vehicle_issue', ['diagnostic_id' => [1]])->assertStatus(404);
        $act('get_vehicle_attention_summary', ['vehicle_id' => 999999])->assertStatus(404);
    }
}
