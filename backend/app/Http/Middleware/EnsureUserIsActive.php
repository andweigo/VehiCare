<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsActive
{
    /**
     * Block suspended/disabled accounts immediately on all authenticated API routes
     * and revoke their active Sanctum token.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->is_active === false) {
            $token = $user->currentAccessToken();
            if ($token && method_exists($token, 'delete')) {
                $token->delete();
            }

            return response()->json([
                'status' => 'error',
                'message' => 'Your account has been suspended. Please contact support.',
                'code' => 'account_suspended',
            ], 401); // 401: the token was just revoked, so the app signs out and says why.
        }

        return $next($request);
    }
}
