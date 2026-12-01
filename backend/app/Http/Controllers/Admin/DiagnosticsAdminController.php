<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Diagnostic;
use Illuminate\Http\Request;

class DiagnosticsAdminController extends Controller
{
    public function index(Request $request)
    {
        $query = Diagnostic::with(['user', 'vehicle.vehicleType', 'vehicle.vehicleBrand', 'vehicle.vehicleModel']);

        if ($request->filled('severity')) {
            $query->where('severity', $request->severity);
        }

        if ($request->filled('input_type')) {
            $query->where('input_type', $request->input_type);
        }

        if ($request->filled('plan_tier')) {
            $query->where('plan_tier', $request->plan_tier);
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('symptoms', 'like', "%{$search}%")
                  ->orWhere('summary', 'like', "%{$search}%");
            });
        }

        $diagnostics = $query->latest()->paginate(10)->withQueryString();
        $totalCount = Diagnostic::count();

        return view('admin.diagnostics.index', compact('diagnostics', 'totalCount'));
    }

    public function show($id)
    {
        $diagnosis = Diagnostic::with(['user', 'vehicle.vehicleType', 'vehicle.vehicleBrand', 'vehicle.vehicleModel', 'serviceReferrals.repairShop'])
            ->findOrFail($id);

        return view('admin.diagnostics.show', compact('diagnosis', 'id'));
    }
}
