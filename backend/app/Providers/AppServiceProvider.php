<?php

namespace App\Providers;

use App\Contracts\RepairShopProviderInterface;
use App\Services\External\OverpassClient;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(RepairShopProviderInterface::class, OverpassClient::class);
        $this->app->singleton(\App\Services\FirebaseService::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if ($this->app->environment('production') || str_starts_with((string) config('app.url'), 'https://')) {
            \Illuminate\Support\Facades\URL::forceScheme('https');
        }

        $this->configureRateLimiting();
    }

    protected function configureRateLimiting(): void
    {
        // General authenticated API traffic (DDoS protection)
        RateLimiter::for('api-global', function (Request $request) {
            $key = $request->user()?->id ? 'user:' . $request->user()->id : 'ip:' . $request->ip();
            return Limit::perMinute(120)->by($key);
        });

        // Public unauthenticated catalog / lookup endpoints
        RateLimiter::for('api-public', function (Request $request) {
            return Limit::perMinute(60)->by('pub:' . $request->ip());
        });

        // Authentication endpoints (login, register, Google auth)
        RateLimiter::for('api-auth', function (Request $request) {
            $email = strtolower(trim((string) $request->input('email', '')));
            return [
                Limit::perMinute(15)->by('auth:' . $request->ip() . ':' . $email),
                Limit::perMinute(30)->by('auth-ip:' . $request->ip()),
            ];
        });

        // AI diagnosis and action endpoints (protects upstream Gemini quota)
        RateLimiter::for('api-ai', function (Request $request) {
            $guestUuid = (string) ($request->header('X-Guest-UUID') ?: $request->input('guest_uuid', ''));
            // /diagnostics is not behind auth:sanctum, so resolve the token explicitly.
            $user = $request->user() ?? \Illuminate\Support\Facades\Auth::guard('sanctum')->user();
            $key = $user?->id
                ? 'ai-user:' . $user->id
                : ($guestUuid !== '' ? 'ai-guest:' . $guestUuid : 'ai-ip:' . $request->ip());
            $limits = [
                Limit::perMinute(25)->by($key),
                Limit::perMinute(60)->by('ai-ip-burst:' . $request->ip()),
            ];
            if (! $user) {
                // Guest UUIDs are client-generated, so a fresh one per request would reset the
                // guest allowance; cap guest AI calls per network per day as well.
                $limits[] = Limit::perDay(30)->by('ai-guest-ip-day:' . $request->ip());
            }
            return $limits;
        });

        // Gemini-backed vehicle validation endpoints
        RateLimiter::for('api-validation', function (Request $request) {
            $key = $request->user()?->id ? 'val-user:' . $request->user()->id : 'val-ip:' . $request->ip();
            return Limit::perMinute(20)->by($key);
        });

        // Sensitive write endpoints (payments, profile edits, vehicle mutations)
        RateLimiter::for('api-write', function (Request $request) {
            $key = $request->user()?->id ? 'write-user:' . $request->user()->id : 'write-ip:' . $request->ip();
            return Limit::perMinute(40)->by($key);
        });

        // Admin login brute-force protection
        RateLimiter::for('admin-login', function (Request $request) {
            $email = strtolower(trim((string) $request->input('email', '')));
            return Limit::perMinute(8)->by('admin-login:' . $request->ip() . ':' . $email);
        });
    }
}
