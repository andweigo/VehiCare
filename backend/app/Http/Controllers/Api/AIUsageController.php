<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AIUsageService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AIUsageController extends Controller
{
    protected AIUsageService $usageService;

    public function __construct(AIUsageService $usageService)
    {
        $this->usageService = $usageService;
    }

    /**
     * Return AI usage statistics for authenticated user or guest.
     */
    public function show(Request $request)
    {
        $user = Auth::guard('sanctum')->user() ?? Auth::user();
        if ($user && $user->is_active === false) {
            $user->currentAccessToken()?->delete();
            return response()->json([
                'status' => 'error',
                'message' => 'Your account has been suspended. Please contact support.',
                'code' => 'account_suspended',
            ], 401); // 401: the token was just revoked, so the app signs out and says why.
        }
        $guestUuid = $request->header('X-Guest-UUID') ?: $request->input('guest_uuid');

        $stats = $this->usageService->getUsageStats($user, $guestUuid);
        // Every plan's live allowances, so upgrade prompts quote what admins configured.
        $stats['plan_limits'] = app(\App\Services\AIRuntimeSettingsService::class)->all();

        return response()->json([
            'status' => 'success',
            'data' => $stats,
        ]);
    }
}
