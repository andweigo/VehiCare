<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Vehicle;
use App\Models\VehicleBrand;
use App\Models\VehicleCorrectionRequest;
use App\Models\VehicleModel;
use App\Models\VehicleType;
use App\Models\User;
use App\Notifications\VehicleCorrectionRequestCompleted;
use App\Services\VehicleValidationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class VehicleController extends Controller
{
    /**
     * Get all vehicle types, brands, models, and years.
     */
    public function index(): JsonResponse
    {
        // Public, unpaginated and rarely changing: cache it so repeated hits stay cheap.
        $vehicleTypes = \Illuminate\Support\Facades\Cache::remember('vehicle-catalog:full', 600, fn () => VehicleType::with([
            'brands.models.years'
        ])->get());

        return response()->json([
            'status' => 'success',
            'data' => $vehicleTypes,
        ]);
    }

    /**
     * Get vehicle types.
     */
    public function types(): JsonResponse
    {
        $vehicleTypes = VehicleType::select(
            'id',
            'name'
        )->get();

        return response()->json([
            'status' => 'success',
            'data' => $vehicleTypes,
        ]);
    }

    /**
     * Get brands for a vehicle type.
     */
    public function brands($vehicleTypeId): JsonResponse
    {
        $vehicleType = VehicleType::findOrFail(
            $vehicleTypeId
        );

        $brands = $vehicleType->brands()
            ->select(
                'id',
                'vehicle_type_id',
                'name'
            )
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $brands,
        ]);
    }

    /**
     * Get models for a brand.
     */
    public function models($brandId): JsonResponse
    {
        $brand = VehicleBrand::findOrFail(
            $brandId
        );

        $models = $brand->models()
            ->select(
                'id',
                'vehicle_brand_id',
                'name'
            )
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $models,
        ]);
    }

    /**
     * Get years for a model.
     */
    public function years($modelId): JsonResponse
    {
        $model = VehicleModel::findOrFail(
            $modelId
        );

        $years = $model->years()
            ->select(
                'id',
                'vehicle_model_id',
                'year'
            )
            ->orderByDesc('year')
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $years,
        ]);
    }

    /**
     * Save a vehicle for the authenticated user.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'vehicle_type_id' => [
                'nullable',
                'exists:vehicle_types,id',
            ],

            'vehicle_brand_id' => [
                'nullable',
                'exists:vehicle_brands,id',
            ],

            'vehicle_model_id' => [
                'nullable',
                'exists:vehicle_models,id',
            ],

            'vehicle_year_id' => [
                'nullable',
                'exists:vehicle_years,id',
            ],

            'custom_brand' => [
                'nullable',
                'string',
                'max:255',
            ],

            'custom_model' => [
                'nullable',
                'string',
                'max:255',
            ],

            'custom_year' => [
                'nullable',
                'string',
                'max:255',
            ],

            'model_number' => [
                'nullable',
                'string',
                'max:255',
            ],

            'vin' => [
                'nullable',
                'string',
                'max:255',
            ],
        ]);

        if (array_key_exists('vin', $validated)) {
            $vinCandidate = strtoupper(trim((string) ($validated['vin'] ?? '')));
            unset($validated['vin']);

            if ($vinCandidate !== '') {
                $typeRecord = !empty($validated['vehicle_type_id'])
                    ? VehicleType::find($validated['vehicle_type_id'])
                    : null;
                $typeName = strtolower((string) ($typeRecord?->name ?? 'car'));
                $isBicycle = str_contains($typeName, 'bicycle') || $typeName === 'bike';

                if (!$isBicycle && !preg_match('/^[A-HJ-NPR-Z0-9]{17}$/i', $vinCandidate)) {
                    return response()->json([
                        'status' => 'error',
                        'message' => 'Vehicle Identification Number (VIN) must be 17 alphanumeric characters (excluding I, O, and Q).',
                    ], 422);
                }

                $validated['model_number'] = $vinCandidate;
            } elseif (!array_key_exists('model_number', $validated)) {
                $validated['model_number'] = null;
            }
        }

        // Enforce server-side AI/existence validation when adding a custom vehicle profile
        $isCustomSubmission = (
            empty($validated['vehicle_brand_id'])
            || empty($validated['vehicle_model_id'])
            || empty($validated['vehicle_year_id'])
        ) && (
            !empty($validated['custom_brand'])
            || !empty($validated['custom_model'])
            || !empty($validated['custom_year'])
        );

        if ($isCustomSubmission) {
            $typeRecord = !empty($validated['vehicle_type_id'])
                ? VehicleType::find($validated['vehicle_type_id'])
                : null;
            $brandName = !empty($validated['custom_brand'])
                ? trim((string) $validated['custom_brand'])
                : (string) (VehicleBrand::find($validated['vehicle_brand_id'] ?? null)?->name ?? '');
            $modelName = !empty($validated['custom_model'])
                ? trim((string) $validated['custom_model'])
                : (string) (VehicleModel::find($validated['vehicle_model_id'] ?? null)?->name ?? '');
            $yearVal = $validated['custom_year'] ?? null;

            $validation = app(VehicleValidationService::class)->validateVehicle([
                'vehicle_type' => (string) ($typeRecord?->name ?? 'Car'),
                'brand' => $brandName,
                'model' => $modelName,
                'year' => $yearVal,
                'custom_brand' => $brandName,
                'custom_model' => $modelName,
                'custom_year' => $yearVal,
                'model_number' => $validated['model_number'] ?? null,
            ]);

            if (
                ($validation['status'] ?? '') === 'invalid'
                || ($validation['status'] ?? '') === 'invalid_vin'
                || ($validation['is_valid'] ?? true) === false
                || ($validation['vehicle_exists'] ?? true) === false
            ) {
                return response()->json([
                    'status' => 'error',
                    'message' => $validation['reason'] ?? 'This custom vehicle could not be verified as a real vehicle.',
                    'validation' => $validation,
                ], 422);
            }
        }

        $user = $request->user();
        $result = DB::transaction(function () use ($user, $validated) {
            $lockedUser = User::whereKey($user->id)->lockForUpdate()->firstOrFail();

            // Idempotency: a retry (lost response, double tap, navigating back
            // and saving again) of the SAME vehicle must return the vehicle that
            // was just created instead of creating a duplicate or tripping the
            // plan limit. Checked before the allowance test on purpose.
            $recentDuplicate = $lockedUser->vehicles()
                ->where('created_at', '>=', now()->subMinutes(2))
                ->where(function ($query) use ($validated) {
                    foreach ($validated as $column => $value) {
                        if ($value === null || $value === '') {
                            $query->whereNull($column);
                        } else {
                            $query->where($column, $value);
                        }
                    }
                })
                ->latest('id')
                ->first();

            if ($recentDuplicate) {
                return [
                    'allowed' => true,
                    'vehicle' => $recentDuplicate->load([
                        'vehicleType',
                        'vehicleBrand',
                        'vehicleModel',
                        'vehicleYear',
                    ]),
                ];
            }

            $lockedUser->checkSubscriptionStatus();
            $vehicleAllowance = $lockedUser->vehicleAllowance();
            $isPremium = $lockedUser->isPremium();

            // Permanently enforce active registered vehicles against allowance for ALL plans
            $countToCheck = $lockedUser->vehicles()->whereNull('archived_at')->count();

            if ($countToCheck >= $vehicleAllowance) {
                return [
                    'allowed' => false,
                    'allowance' => $vehicleAllowance,
                    'is_premium' => $isPremium,
                ];
            }

            $vehicle = $lockedUser->vehicles()->create($validated);
            $hasActiveVehicle = $lockedUser->active_vehicle_id
                && $lockedUser->activeVehicles()->whereKey($lockedUser->active_vehicle_id)->exists();
            if (! $hasActiveVehicle) {
                $lockedUser->active_vehicle_id = $vehicle->id;
                $lockedUser->save();
            }

            return [
                'allowed' => true,
                'vehicle' => $vehicle->load([
                    'vehicleType',
                    'vehicleBrand',
                    'vehicleModel',
                    'vehicleYear',
                ]),
            ];
        }, 3);

        if (! $result['allowed']) {
            $message = $result['is_premium']
                ? 'Your Premium plan allows up to '.$result['allowance'].' vehicle profile(s).'
                : 'Your Free plan allows only '.$result['allowance'].' registered vehicle. Upgrade to Premium to add more vehicles.';

            return response()->json([
                'status' => 'error',
                'message' => $message,
            ], 422);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Vehicle saved successfully.',
            'data' => $result['vehicle'],
        ], 201);
    }

    /**
     * Get vehicles belonging to the authenticated user.
     */
    public function myVehicles(Request $request): JsonResponse
    {
        $user = $request->user();
        $activeVehicleId = $user->active_vehicle_id;

        $vehicles = $user
            ->vehicles()
            ->whereNull('archived_at')
            ->with([
                'vehicleType',
                'vehicleBrand',
                'vehicleModel',
                'vehicleYear',
            ])
            ->latest()
            ->get()
            ->transform(function ($vehicle) use ($activeVehicleId) {
                $vehicle->isActive = $activeVehicleId && $vehicle->id === $activeVehicleId;
                $vehicle->isArchived = false;
                return $vehicle;
            });

        return response()->json([
            'status' => 'success',
            'data' => $vehicles,
        ]);
    }

    /** The vehicle's health score with the reasons behind it (same formula Revy uses). */
    public function health(Request $request, $id): JsonResponse
    {
        $vehicle = $request->user()->vehicles()->whereNull('archived_at')->findOrFail($id);

        return response()->json([
            'status' => 'success',
            'data' => app(\App\Services\VehicleHealthService::class)->forVehicle($vehicle),
        ]);
    }

    public function show(Request $request, $id): JsonResponse
    {
        $vehicle = $request->user()
            ->vehicles()
            ->with([
                'vehicleType',
                'vehicleBrand',
                'vehicleModel',
                'vehicleYear',
            ])
            ->findOrFail($id);

        return response()->json([
            'status' => 'success',
            'data' => $vehicle,
        ]);
    }

    public function setActiveVehicle(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'vehicle_id' => ['required', 'integer', 'exists:vehicles,id'],
        ]);

        $vehicle = $request->user()
            ->vehicles()
            ->findOrFail($validated['vehicle_id']);

        if ($vehicle->archived_at) {
            return response()->json([
                'status' => 'error',
                'message' => 'An archived vehicle cannot be set as the active vehicle.',
            ], 422);
        }

        $user = $request->user();
        $user->active_vehicle_id = $vehicle->id;
        $user->save();

        return response()->json([
            'status' => 'success',
            'message' => 'Active vehicle updated successfully.',
            'data' => [
                'active_vehicle_id' => $vehicle->id,
                'vehicle' => $vehicle,
            ],
        ]);
    }

    public function update(Request $request, $id): JsonResponse
    {
        $validated = $request->validate([
            'vehicle_type_id' => [
                'nullable',
                'exists:vehicle_types,id',
            ],

            'vehicle_brand_id' => [
                'nullable',
                'exists:vehicle_brands,id',
            ],

            'vehicle_model_id' => [
                'nullable',
                'exists:vehicle_models,id',
            ],

            'vehicle_year_id' => [
                'nullable',
                'exists:vehicle_years,id',
            ],

            'custom_brand' => [
                'nullable',
                'string',
                'max:255',
            ],

            'custom_model' => [
                'nullable',
                'string',
                'max:255',
            ],

            'custom_year' => [
                'nullable',
                'string',
                'max:255',
            ],

            'model_number' => [
                'nullable',
                'string',
                'max:255',
            ],

            'vin' => [
                'nullable',
                'string',
                'max:255',
            ],
        ]);

        $vehicle = $request->user()
            ->vehicles()
            ->with('vehicleType')
            ->findOrFail($id);

        if (array_key_exists('vin', $validated)) {
            $vinCandidate = strtoupper(trim((string) ($validated['vin'] ?? '')));
            unset($validated['vin']);

            if ($vinCandidate !== '') {
                $typeRecord = !empty($validated['vehicle_type_id'])
                    ? VehicleType::find($validated['vehicle_type_id'])
                    : $vehicle->vehicleType;
                $typeName = strtolower((string) ($typeRecord?->name ?? 'car'));
                $isBicycle = str_contains($typeName, 'bicycle') || $typeName === 'bike';

                if (!$isBicycle && !preg_match('/^[A-HJ-NPR-Z0-9]{17}$/i', $vinCandidate)) {
                    return response()->json([
                        'status' => 'error',
                        'message' => 'Vehicle Identification Number (VIN) must be 17 alphanumeric characters (excluding I, O, and Q).',
                    ], 422);
                }

                $validated['model_number'] = $vinCandidate;
            } elseif (!array_key_exists('model_number', $validated)) {
                $validated['model_number'] = null;
            }
        }

        if ($vehicle->archived_at) {
            return response()->json([
                'status' => 'error',
                'message' => 'Archived vehicles cannot be corrected.',
            ], 403);
        }

        $correctionRequest = VehicleCorrectionRequest::where('vehicle_id', $vehicle->id)
            ->where('status', 'approved')
            ->where('edit_expires_at', '>', now())
            ->whereNull('completed_at')
            ->latest('approved_at')
            ->first();

        if (! $correctionRequest) {
            return response()->json([
                'status' => 'error',
                'message' => 'Vehicle profile corrections must be requested and approved before fields can be updated.',
            ], 403);
        }

        $allowedFields = (array) $correctionRequest->requested_fields;
        $expandedAllowedFields = $allowedFields;
        if (in_array('vehicle_model_id', $allowedFields) && !in_array('custom_model', $expandedAllowedFields)) {
            $expandedAllowedFields[] = 'custom_model';
        }
        if (in_array('custom_model', $allowedFields) && !in_array('vehicle_model_id', $expandedAllowedFields)) {
            $expandedAllowedFields[] = 'vehicle_model_id';
        }
        if (in_array('vehicle_brand_id', $allowedFields) && !in_array('custom_brand', $expandedAllowedFields)) {
            $expandedAllowedFields[] = 'custom_brand';
        }
        if (in_array('custom_brand', $allowedFields) && !in_array('vehicle_brand_id', $expandedAllowedFields)) {
            $expandedAllowedFields[] = 'vehicle_brand_id';
        }
        if (in_array('vehicle_year_id', $allowedFields) && !in_array('custom_year', $expandedAllowedFields)) {
            $expandedAllowedFields[] = 'custom_year';
        }
        if (in_array('custom_year', $allowedFields) && !in_array('vehicle_year_id', $expandedAllowedFields)) {
            $expandedAllowedFields[] = 'vehicle_year_id';
        }
        if (in_array('vin', $allowedFields) && !in_array('model_number', $expandedAllowedFields)) {
            $expandedAllowedFields[] = 'model_number';
        }
        if (in_array('model_number', $allowedFields) && !in_array('vin', $expandedAllowedFields)) {
            $expandedAllowedFields[] = 'vin';
        }

        $changedFields = [];

        foreach ($validated as $field => $value) {
            $existingValue = $vehicle->{$field};

            if (is_string($existingValue)) {
                $existingValue = trim($existingValue);
            }

            if (is_string($value)) {
                $value = trim($value);
            }

            if ((string) $existingValue !== (string) $value) {
                $changedFields[] = $field;
            }
        }

        if (empty($changedFields)) {
            return response()->json([
                'status' => 'error',
                'message' => 'No changes were detected for the vehicle profile.',
            ], 422);
        }

        $unauthorizedFields = array_diff($changedFields, $expandedAllowedFields);

        if (! empty($unauthorizedFields)) {
            return response()->json([
                'status' => 'error',
                'message' => 'You may only modify approved correction fields for this vehicle.',
                'fields' => array_values($unauthorizedFields),
            ], 403);
        }

        $vehicle->applyCorrectionValues($validated);
        $vehicle->save();

        $correctionRequest->status = 'completed';
        $correctionRequest->completed_at = now();
        $correctionRequest->save();

        $correctionRequest->user->notify(new VehicleCorrectionRequestCompleted($correctionRequest));

        $vehicle->load([
            'vehicleType',
            'vehicleBrand',
            'vehicleModel',
            'vehicleYear',
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Vehicle updated successfully.',
            'data' => $vehicle,
        ]);
    }

    public function destroy(Request $request, $id): JsonResponse
    {
        return response()->json([
            'status' => 'error',
            'message' => 'Archiving vehicles has been removed. To fix a vehicle profile, submit a Vehicle Correction Request.',
        ], 410);
    }

    public function unarchive(Request $request, $id): JsonResponse
    {
        return response()->json([
            'status' => 'error',
            'message' => 'Vehicle archiving is no longer available in VehiCare.',
        ], 410);
    }
}
