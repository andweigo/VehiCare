<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SecurityHeadersMiddleware
{
    /**
     * Max raw JSON body size (in bytes) for standard non-media endpoints (2 MB).
     */
    private const MAX_STANDARD_JSON_BYTES = 2 * 1024 * 1024;

    public function handle(Request $request, Closure $next): Response
    {
        // Reject oversized JSON payloads on non-diagnostic endpoints (DDoS memory guard)
        if (
            $request->isJson() &&
            ! $request->is('api/diagnostics') &&
            ! $request->is('api/diagnostics/*')
        ) {
            $contentLength = (int) $request->header('Content-Length', 0);
            if ($contentLength > self::MAX_STANDARD_JSON_BYTES) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Request payload too large.',
                ], 413);
            }
        }

        /** @var Response $response */
        $response = $next($request);

        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
        $response->headers->remove('X-Powered-By');

        if ($request->isSecure()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        return $response;
    }
}
