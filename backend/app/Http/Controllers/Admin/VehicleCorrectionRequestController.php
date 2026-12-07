<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\VehicleCorrectionRequest;
use App\Notifications\VehicleCorrectionRequestApproved;
use App\Notifications\VehicleCorrectionRequestRejected;
use App\Services\AdminActionAuditService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;

class VehicleCorrectionRequestController extends Controller
{
    public function index()
    {
        $requests = VehicleCorrectionRequest::with(['user', 'vehicle.vehicleType', 'vehicle.vehicleBrand', 'vehicle.vehicleModel', 'vehicle.vehicleYear', 'approver'])
            ->latest('submitted_at')
            ->paginate(10)
            ->withQueryString();

        return view('admin.correction-requests.index', compact('requests'));
    }

    public function show($id)
    {
        $request = VehicleCorrectionRequest::with(['user', 'vehicle.vehicleType', 'vehicle.vehicleBrand', 'vehicle.vehicleModel', 'vehicle.vehicleYear', 'approver'])
            ->findOrFail($id);

        return view('admin.correction-requests.show', compact('request'));
    }

    public function approve(Request $request, $id)
    {
        $correctionRequest = VehicleCorrectionRequest::with(['user', 'vehicle'])->findOrFail($id);

        // Concurrency Safety: Check if already processed
        if ($correctionRequest->status !== 'pending') {
            return back()->withErrors(['status' => 'This request has already been processed and is no longer pending.']);
        }

        $request->validate([
            'edit_expires_at' => ['nullable', 'date', 'after:now'],
            'admin_notes' => ['nullable', 'string', 'max:1000'],
        ]);

        try {
            $alreadyProcessed = false;
            DB::transaction(function () use ($request, $id, &$alreadyProcessed) {
                $correctionRequest = VehicleCorrectionRequest::with(['user', 'vehicle'])
                    ->whereKey($id)
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($correctionRequest->status !== 'pending') {
                    $alreadyProcessed = true;
                    return;
                }

                $vehicle = $correctionRequest->vehicle;
                if (! $vehicle) {
                    throw new \RuntimeException('The associated vehicle no longer exists.');
                }
                $allowedFields = array_values(array_filter(
                    (array) $correctionRequest->requested_fields,
                    static fn ($field) => is_string($field) && $field !== ''
                ));
                $rawRequestedValues = (array) $correctionRequest->requested_values;
                $requestedValues = ! empty($allowedFields)
                    ? array_intersect_key($rawRequestedValues, array_flip($allowedFields))
                    : $rawRequestedValues;

                // Step 3: Apply only explicitly requested values to actual vehicle record safely
                $vehicle->applyCorrectionValues($requestedValues);
                $vehicle->save();

                // Step 4: Update request status and metadata
                $expiration = $request->input('edit_expires_at') ? now()->parse($request->input('edit_expires_at')) : now()->addDays(3);
                $correctionRequest->status = 'approved';
                $correctionRequest->approved_at = now();
                $correctionRequest->completed_at = now();
                $correctionRequest->edit_expires_at = $expiration;
                $correctionRequest->approved_by = $request->user()->id;
                $correctionRequest->admin_notes = $request->input('admin_notes');
                $correctionRequest->save();

                // Step 5: Send notification to user & record admin audit trail
                $correctionRequest->user?->notify(new VehicleCorrectionRequestApproved($correctionRequest));
                app(AdminActionAuditService::class)->record(
                    $request->user(),
                    'vehicle_correction_approved',
                    'vehicle_correction_request',
                    $correctionRequest->id,
                    ['vehicle_id' => $vehicle->id, 'user_id' => $correctionRequest->user_id]
                );
            });

            if ($alreadyProcessed) {
                return back()->withErrors(['status' => 'This request has already been processed and is no longer pending.']);
            }
        } catch (Throwable $e) {
            return back()->withErrors(['error' => 'Failed to apply vehicle update: ' . $e->getMessage()]);
        }

        return back()->with('status', 'Correction request approved and vehicle details updated successfully.');
    }

    public function reject(Request $request, $id)
    {
        $correctionRequest = VehicleCorrectionRequest::with(['user', 'vehicle'])->findOrFail($id);

        // Concurrency Safety: Check if already processed
        if ($correctionRequest->status !== 'pending') {
            return back()->withErrors(['status' => 'This request has already been processed and is no longer pending.']);
        }

        // Rejection reason is strictly mandatory
        $validated = $request->validate([
            'admin_notes' => ['required', 'string', 'min:3', 'max:1000'],
        ], [
            'admin_notes.required' => 'A rejection reason is required before rejecting this edit request.',
        ]);

        try {
            $alreadyProcessed = false;
            DB::transaction(function () use ($request, $id, $validated, &$alreadyProcessed) {
                $correctionRequest = VehicleCorrectionRequest::with(['user', 'vehicle'])
                    ->whereKey($id)
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($correctionRequest->status !== 'pending') {
                    $alreadyProcessed = true;
                    return;
                }

                $correctionRequest->status = 'rejected';
                $correctionRequest->rejected_at = now();
                $correctionRequest->admin_notes = $validated['admin_notes'];
                $correctionRequest->save();

                $correctionRequest->user->notify(new VehicleCorrectionRequestRejected($correctionRequest));
                app(AdminActionAuditService::class)->record(
                    $request->user(),
                    'vehicle_correction_rejected',
                    'vehicle_correction_request',
                    $correctionRequest->id,
                    ['vehicle_id' => $correctionRequest->vehicle_id, 'user_id' => $correctionRequest->user_id]
                );
            });

            if ($alreadyProcessed) {
                return back()->withErrors(['status' => 'This request has already been processed and is no longer pending.']);
            }
        } catch (Throwable $e) {
            return back()->withErrors(['error' => 'Failed to reject request: ' . $e->getMessage()]);
        }

        return back()->with('status', 'Correction request rejected successfully.');
    }
}
