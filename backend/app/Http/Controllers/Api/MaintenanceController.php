<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MaintenanceRecord;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class MaintenanceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! Schema::hasTable('maintenance_records')) {
            return response()->json(['data' => []]);
        }

        $query = MaintenanceRecord::where('user_id', $user->id)
            ->with(['vehicle.vehicleBrand', 'vehicle.vehicleModel', 'vehicle.vehicleYear']);

        if ($request->has('vehicle_id')) {
            $query->where('vehicle_id', $request->query('vehicle_id'));
        }

        $records = $query->latest('created_at')->get();

        return response()->json([
            'data' => $records,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! Schema::hasTable('maintenance_records')) {
            return response()->json(['message' => 'Maintenance table not migrated yet.'], 503);
        }

        $validated = $request->validate([
            'vehicle_id' => 'required|integer|exists:vehicles,id',
            'diagnostic_id' => [
                'nullable',
                'integer',
                \Illuminate\Validation\Rule::exists('diagnostics', 'id')->where('user_id', $user->id),
            ],
            'title' => 'required|string|max:255',
            'service_type' => 'nullable|string|max:100',
            'status' => 'nullable|string|in:pending,in_progress,completed,cancelled',
            'is_inspection' => 'nullable|boolean',
            'urgency' => 'nullable|string|max:30',
        ] + MaintenanceRecord::valueRules());

        $ownsVehicle = $user->vehicles()->where('id', $validated['vehicle_id'])->exists();
        if (! $ownsVehicle) {
            return response()->json(['message' => 'Vehicle ownership verification failed.'], 403);
        }

        // A record only counts as a finished service when the caller says so (or gives the date it was done).
        $status = $validated['status'] ?? (! empty($validated['performed_at']) ? 'completed' : 'pending');

        return DB::transaction(function () use ($user, $validated, $status) {
            // Two taps at the same moment wait for each other here, so the second one sees the first record.
            $user->vehicles()->whereKey($validated['vehicle_id'])->lockForUpdate()->first();
            $duplicateQuery = MaintenanceRecord::where('user_id', $user->id)
                ->where('vehicle_id', $validated['vehicle_id'])
                ->where('title', trim($validated['title']))
                ->where('status', $status);

            // Recommendations are synchronized whenever the maintenance screen
            // loads. Keep one pending record per vehicle/title rather than adding
            // duplicates on every refresh. Completed records retain the original
            // short duplicate window so users can log the same service again later.
            if ($status !== 'pending') {
                $duplicateQuery->where('created_at', '>=', now()->subMinutes(2));
            }

            $recentDuplicate = $duplicateQuery->latest('id')->lockForUpdate()->first();

            if ($recentDuplicate) {
                return response()->json([
                    'message' => 'Maintenance record already saved.',
                    'data' => $recentDuplicate->load(['vehicle.vehicleBrand', 'vehicle.vehicleModel', 'vehicle.vehicleYear']),
                ], 200);
            }

            $record = MaintenanceRecord::create([
                'user_id' => $user->id,
                'vehicle_id' => $validated['vehicle_id'],
                'diagnostic_id' => $validated['diagnostic_id'] ?? null,
                'title' => $validated['title'],
                'description' => $validated['description'] ?? null,
                'service_type' => $validated['service_type'] ?? 'General Inspection',
                'status' => $status,
                'performed_at' => $status === 'completed'
                    ? ($validated['performed_at'] ?? now())
                    : ($validated['performed_at'] ?? null),
                'due_date' => $validated['due_date'] ?? null,
                'cost' => $validated['cost'] ?? 0,
                'odometer' => $validated['odometer'] ?? null,
                'notes' => $validated['notes'] ?? null,
                'is_inspection' => $validated['is_inspection'] ?? true,
                'urgency' => $validated['urgency'] ?? 'Routine',
            ]);

            $record->load(['vehicle.vehicleBrand', 'vehicle.vehicleModel', 'vehicle.vehicleYear']);

            return response()->json([
                'message' => 'Maintenance record created successfully.',
                'data' => $record,
            ], 201);
        });
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $user = $request->user();

        if (! Schema::hasTable('maintenance_records')) {
            return response()->json(['message' => 'Record not found.'], 404);
        }

        $record = MaintenanceRecord::where('id', $id)
            ->where('user_id', $user->id)
            ->with(['vehicle.vehicleBrand', 'vehicle.vehicleModel', 'vehicle.vehicleYear'])
            ->first();

        if (! $record) {
            return response()->json(['message' => 'Maintenance record not found or unauthorized.'], 404);
        }

        return response()->json(['data' => $record]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $user = $request->user();

        if (! Schema::hasTable('maintenance_records')) {
            return response()->json(['message' => 'Record not found.'], 404);
        }

        $record = MaintenanceRecord::where('id', $id)
            ->where('user_id', $user->id)
            ->first();

        if (! $record) {
            return response()->json(['message' => 'Maintenance record not found or unauthorized.'], 404);
        }

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:255',
            'service_type' => 'nullable|string|max:100',
            'status' => 'nullable|string|in:pending,in_progress,completed,cancelled',
            'is_inspection' => 'nullable|boolean',
            'urgency' => 'nullable|string|max:30',
        ] + MaintenanceRecord::valueRules());

        if (array_key_exists('status', $validated) && $record->blocksStatusChangeTo($validated['status'])) {
            return response()->json([
                'message' => "Completed services can't be reopened. Log a new task instead.",
                'code' => 'COMPLETED_RECORD_LOCKED',
            ], 422);
        }

        if (array_key_exists('status', $validated)) {
            if ($validated['status'] === 'completed' && empty($validated['performed_at'])) {
                $validated['performed_at'] = now();
            } elseif ($validated['status'] !== 'completed') {
                $validated['performed_at'] = null;
            }
        }

        $record->update($validated);
        $record->load(['vehicle.vehicleBrand', 'vehicle.vehicleModel', 'vehicle.vehicleYear']);

        return response()->json([
            'message' => 'Maintenance record updated successfully.',
            'data' => $record,
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $user = $request->user();

        if (! Schema::hasTable('maintenance_records')) {
            return response()->json(['message' => 'Record not found.'], 404);
        }

        $record = MaintenanceRecord::where('id', $id)
            ->where('user_id', $user->id)
            ->first();

        if (! $record) {
            return response()->json(['message' => 'Maintenance record not found or unauthorized.'], 404);
        }

        $record->delete();

        return response()->json(['message' => 'Maintenance record deleted successfully.']);
    }
}
