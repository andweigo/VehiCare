<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserConsent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AccountDeletionTest extends TestCase
{
    use RefreshDatabase;

    public function test_email_user_can_permanently_delete_account_and_associated_data(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('diagnostics/user-photo.jpg', 'fake-image-bytes');

        $user = User::factory()->create([
            'email' => 'privacy-user@example.com',
            'password' => Hash::make('SecurePass123!'),
            'role' => User::ROLE_USER,
            'auth_provider' => 'email',
            'is_active' => true,
        ]);

        $admin = User::factory()->create([
            'email' => 'grant-admin@example.com',
            'role' => User::ROLE_ADMIN,
            'is_active' => true,
        ]);

        $token = $user->createToken('vehicare-mobile')->plainTextToken;

        UserConsent::recordCurrentVersions($user, UserConsent::SOURCE_REGISTRATION);

        $vehicleId = DB::table('vehicles')->insertGetId([
            'user_id' => $user->id,
            'custom_brand' => 'Honda',
            'custom_model' => 'Civic',
            'custom_year' => 2022,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $user->update(['active_vehicle_id' => $vehicleId]);

        $diagnosticId = DB::table('diagnostics')->insertGetId([
            'user_id' => $user->id,
            'vehicle_id' => $vehicleId,
            'input_type' => 'image',
            'symptoms' => 'Check engine light on',
            'image_path' => '/storage/diagnostics/user-photo.jpg',
            'summary' => 'Possible sensor issue',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        if (Schema::hasTable('manual_premium_grants')) {
            DB::table('manual_premium_grants')->insert([
                'user_id' => $user->id,
                'admin_id' => $admin->id,
                'billing_cycle' => 'monthly',
                'status' => 'active',
                'reason' => 'Test grant',
                'granted_at' => now(),
                'expires_at' => now()->addMonth(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        if (Schema::hasTable('otp_codes')) {
            DB::table('otp_codes')->insert([
                'email' => $user->email,
                'code_hash' => Hash::make('123456'),
                'purpose' => 'registration',
                'attempts' => 0,
                'expires_at' => now()->addMinutes(10),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $response = $this->withToken($token)->deleteJson('/api/user', [
            'password' => 'SecurePass123!',
            'confirmation' => 'DELETE',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('users', ['id' => $user->id]);
        $this->assertDatabaseMissing('vehicles', ['id' => $vehicleId]);
        $this->assertDatabaseMissing('diagnostics', ['id' => $diagnosticId]);
        $this->assertDatabaseMissing('user_consents', ['user_id' => $user->id]);
        $this->assertDatabaseMissing('personal_access_tokens', ['tokenable_id' => $user->id]);

        if (Schema::hasTable('manual_premium_grants')) {
            $this->assertDatabaseMissing('manual_premium_grants', ['user_id' => $user->id]);
        }

        if (Schema::hasTable('otp_codes')) {
            $this->assertDatabaseMissing('otp_codes', ['email' => $user->email]);
        }

        Storage::disk('public')->assertMissing('diagnostics/user-photo.jpg');
    }

    public function test_email_user_deletion_rejects_wrong_password(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('CorrectPass123!'),
            'role' => User::ROLE_USER,
            'auth_provider' => 'email',
        ]);

        $token = $user->createToken('vehicare-mobile')->plainTextToken;

        $this->withToken($token)->deleteJson('/api/user', [
            'password' => 'WrongPass999!',
            'confirmation' => 'DELETE',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['password']);

        $this->assertDatabaseHas('users', ['id' => $user->id]);
    }

    public function test_deletion_requires_explicit_delete_confirmation_word(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('CorrectPass123!'),
            'role' => User::ROLE_USER,
            'auth_provider' => 'email',
        ]);

        $token = $user->createToken('vehicare-mobile')->plainTextToken;

        $this->withToken($token)->deleteJson('/api/user', [
            'password' => 'CorrectPass123!',
            'confirmation' => 'YES',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['confirmation']);

        $this->assertDatabaseHas('users', ['id' => $user->id]);
    }

    public function test_google_user_can_delete_account_without_password(): void
    {
        $user = User::factory()->create([
            'email' => 'google-rider@example.com',
            'role' => User::ROLE_USER,
            'auth_provider' => 'google',
            'firebase_uid' => 'fb-google-uid-123',
        ]);

        $token = $user->createToken('vehicare-mobile')->plainTextToken;

        $this->withToken($token)->deleteJson('/api/user', [
            'confirmation' => 'delete',
        ])->assertStatus(200)
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('users', ['id' => $user->id]);
    }

    public function test_legacy_google_only_user_with_email_provider_default_can_delete_with_verified_firebase_token(): void
    {
        config(['services.firebase.api_key' => 'test-firebase-api-key']);

        Http::fake([
            'https://www.googleapis.com/identitytoolkit/v3/relyingparty/getAccountInfo*' => Http::response([
                'users' => [[
                    'localId' => 'fb-legacy-google-uid',
                    'email' => 'legacy-google@example.com',
                    'emailVerified' => true,
                    'providerUserInfo' => [
                        ['providerId' => 'google.com'],
                    ],
                ]],
            ], 200),
        ]);

        $user = User::factory()->create([
            'email' => 'legacy-google@example.com',
            'role' => User::ROLE_USER,
            'auth_provider' => 'email',
            'firebase_uid' => 'fb-legacy-google-uid',
        ]);

        $token = $user->createToken('vehicare-mobile')->plainTextToken;

        $this->withToken($token)->deleteJson('/api/user', [
            'confirmation' => 'DELETE',
            'id_token' => 'fake-google-id-token',
        ])->assertStatus(200)
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('users', ['id' => $user->id]);
    }

    public function test_email_password_user_cannot_bypass_password_check_using_firebase_token(): void
    {
        config(['services.firebase.api_key' => 'test-firebase-api-key']);

        Http::fake([
            'https://www.googleapis.com/identitytoolkit/v3/relyingparty/getAccountInfo*' => Http::response([
                'users' => [[
                    'localId' => 'fb-password-uid',
                    'email' => 'hybrid-user@example.com',
                    'emailVerified' => true,
                    'providerUserInfo' => [
                        ['providerId' => 'google.com'],
                        ['providerId' => 'password'],
                    ],
                ]],
            ], 200),
        ]);

        $user = User::factory()->create([
            'email' => 'hybrid-user@example.com',
            'password' => Hash::make('RealPass123!'),
            'role' => User::ROLE_USER,
            'auth_provider' => 'email',
            'firebase_uid' => 'fb-password-uid',
        ]);

        $token = $user->createToken('vehicare-mobile')->plainTextToken;

        $this->withToken($token)->deleteJson('/api/user', [
            'confirmation' => 'DELETE',
            'id_token' => 'fake-hybrid-id-token',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['password']);

        $this->assertDatabaseHas('users', ['id' => $user->id]);
    }

    public function test_admin_account_cannot_be_deleted_via_mobile_api(): void
    {
        $admin = User::factory()->create([
            'email' => 'admin@vehicare.local',
            'password' => Hash::make('AdminPass123!'),
            'role' => User::ROLE_ADMIN,
        ]);

        $token = $admin->createToken('vehicare-mobile')->plainTextToken;

        $this->withToken($token)->deleteJson('/api/user', [
            'password' => 'AdminPass123!',
            'confirmation' => 'DELETE',
        ])->assertStatus(403);

        $this->assertDatabaseHas('users', ['id' => $admin->id]);
    }
}
