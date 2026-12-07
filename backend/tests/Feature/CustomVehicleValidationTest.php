<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\VehicleType;
use App\Services\AI\AIServiceClient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\Sanctum;
use Mockery;
use Tests\TestCase;

class CustomVehicleValidationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_validate_endpoint_rejects_gibberish_without_blaming_year(): void
    {
        $response = $this->postJson('/api/vehicles/validate', [
            'vehicle_type' => 'Car',
            'brand' => 'asdfghj',
            'model' => 'Batmobile',
            'year' => 2023,
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('validation.is_valid', false)
            ->assertJsonPath('validation.vehicle_exists', false)
            ->assertJsonPath('validation.status', 'invalid')
            ->assertJsonPath('validation.issue_type', 'gibberish')
            ->assertJsonPath('validation.year_valid', true)
            ->assertJsonPath('validation.suggested_years', []);
    }

    public function test_validate_endpoint_uses_ai_service_and_rejects_nonexistent_model(): void
    {
        $mockClient = Mockery::mock(AIServiceClient::class);
        $mockClient->shouldReceive('validateVehicle')
            ->once()
            ->with('Car', 'Honda', 'HyperFalcon9000', 2023, null)
            ->andReturn([
                'is_valid' => false,
                'vehicle_exists' => false,
                'brand_exists' => true,
                'model_exists' => false,
                'type_matches' => true,
                'year_valid' => true,
                'issue_type' => 'nonexistent_model',
                'status' => 'invalid',
                'confidence' => 0.96,
                'production_year_start' => null,
                'production_year_end' => null,
                'suggested_years' => [],
                'suggested_correction' => 'Did you mean Honda Civic?',
                'reason' => 'Honda does not manufacture a model called "HyperFalcon9000".',
            ]);

        $this->app->instance(AIServiceClient::class, $mockClient);

        $response = $this->postJson('/api/vehicles/validate', [
            'vehicle_type' => 'Car',
            'brand' => 'Honda',
            'model' => 'HyperFalcon9000',
            'year' => 2023,
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('validation.is_valid', false)
            ->assertJsonPath('validation.vehicle_exists', false)
            ->assertJsonPath('validation.issue_type', 'nonexistent_model')
            ->assertJsonPath('validation.year_valid', true)
            ->assertJsonPath('validation.suggested_correction', 'Did you mean Honda Civic?')
            ->assertJsonPath('validation.reason', 'Honda does not manufacture a model called "HyperFalcon9000".');
    }

    public function test_store_blocks_nonexistent_custom_vehicle_and_allows_verified_custom_vehicle(): void
    {
        $type = VehicleType::create(['name' => 'Motorcycle']);
        $user = User::factory()->create([
            'subscription_plan' => User::SUBSCRIPTION_PREMIUM,
            'subscription_status' => User::SUBSCRIPTION_STATUS_ACTIVE,
            'subscription_expires_at' => now()->addMonth(),
            'vehicle_limit' => User::VEHICLE_LIMIT_PREMIUM,
        ]);
        Sanctum::actingAs($user);

        $mockClient = Mockery::mock(AIServiceClient::class);
        $mockClient->shouldReceive('validateVehicle')
            ->once()
            ->with('Motorcycle', 'Yamaha', 'SpaceRocketX', 2024, null)
            ->andReturn([
                'is_valid' => false,
                'vehicle_exists' => false,
                'brand_exists' => true,
                'model_exists' => false,
                'type_matches' => true,
                'year_valid' => true,
                'issue_type' => 'nonexistent_model',
                'status' => 'invalid',
                'confidence' => 0.97,
                'reason' => 'Yamaha does not manufacture a motorcycle called "SpaceRocketX".',
            ]);
        $mockClient->shouldReceive('validateVehicle')
            ->once()
            ->with('Motorcycle', 'CFMoto', '450SR', 2024, null)
            ->andReturn([
                'is_valid' => true,
                'vehicle_exists' => true,
                'brand_exists' => true,
                'model_exists' => true,
                'type_matches' => true,
                'year_valid' => true,
                'issue_type' => 'none',
                'status' => 'verified',
                'confidence' => 0.95,
                'production_year_start' => 2022,
                'production_year_end' => 2026,
                'suggested_years' => [2022, 2023, 2024, 2025, 2026],
                'reason' => 'CFMoto 450SR is a verified production motorcycle.',
            ]);

        $this->app->instance(AIServiceClient::class, $mockClient);

        // 1. Fake custom vehicle is rejected with 422
        $rejected = $this->postJson('/api/vehicles', [
            'vehicle_type_id' => $type->id,
            'custom_brand' => 'Yamaha',
            'custom_model' => 'SpaceRocketX',
            'custom_year' => '2024',
        ]);
        $rejected->assertStatus(422)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('validation.vehicle_exists', false);

        // 2. Verified real custom vehicle is accepted with 201
        $accepted = $this->postJson('/api/vehicles', [
            'vehicle_type_id' => $type->id,
            'custom_brand' => 'CFMoto',
            'custom_model' => '450SR',
            'custom_year' => '2024',
        ]);
        $accepted->assertStatus(201)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.custom_brand', 'CFMoto');
    }
}
