<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\FirebaseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /**
     * Register a new user.
     */
    public function register(Request $request): JsonResponse
    {
        /*
         * Retry of an interrupted registration: the account exists but its
         * email was never verified (OTP not completed). Allow the same person
         * (proven by the password) to resume instead of failing with
         * "email already taken" or creating a duplicate account.
         */
        $normalizedEmail = strtolower(trim((string) $request->input('email')));
        if ($normalizedEmail !== '') {
            $request->merge(['email' => $normalizedEmail]);
        }

        $existingUnverified = User::where('email', $normalizedEmail)
            ->whereNull('email_verified_at')
            ->first();

        $resumingUnverified = $existingUnverified
            && Hash::check((string) $request->input('password'), $existingUnverified->password);

        $emailRules = ['required', 'email', 'max:255'];
        if (! $resumingUnverified) {
            $emailRules[] = 'unique:users,email';
        }

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'min:2',
                'max:100',
                'regex:/^[\p{L}][\p{L}\s.\'\-]+$/u',
            ],

            'email' => $emailRules,

            'password' => [
                'required',
                'string',
                'min:8',
                'max:72',
                'confirmed',
                'regex:/[A-Z]/',
                'regex:/[a-z]/',
                'regex:/[0-9]/',
                'regex:/[^A-Za-z0-9]/',
            ],

            'firebase_uid' => [
                'nullable',
                'string',
                'max:191',
                // Client-supplied: never let it point at another account's Firebase identity.
                \Illuminate\Validation\Rule::unique('users', 'firebase_uid')->ignore($resumingUnverified ? $existingUnverified->id : null),
            ],

            // Explicit agreement to the Terms and acknowledgement of the Privacy
            // Policy. Required to create an account; never inferred.
            'accepted_terms' => ['required', 'accepted'],
            'terms_version' => ['required', 'string', 'max:32'],
            'privacy_version' => ['required', 'string', 'max:32'],
        ], [
            'name.required' => 'Please enter your full name.',
            'name.min' => 'Name must be at least 2 characters long.',
            'name.max' => 'Name cannot exceed 100 characters.',
            'name.regex' => 'Name can only contain letters, spaces, hyphens, apostrophes, and periods, and must start with a letter.',
            'accepted_terms.required' => 'You must agree to the Terms and Conditions and acknowledge the Privacy Policy to create an account.',
            'accepted_terms.accepted' => 'You must agree to the Terms and Conditions and acknowledge the Privacy Policy to create an account.',
        ]);

        if (
            $validated['terms_version'] !== (string) config('legal.terms_version')
            || $validated['privacy_version'] !== (string) config('legal.privacy_version')
        ) {
            return response()->json([
                'status' => 'error',
                'code' => 'policy_version_mismatch',
                'message' => 'The Terms and Privacy Policy have been updated. Please review the latest versions and try again.',
                'data' => [
                    'terms_version' => (string) config('legal.terms_version'),
                    'privacy_version' => (string) config('legal.privacy_version'),
                ],
            ], 409);
        }

        $cleanName = trim((string) preg_replace('/\s+/', ' ', $validated['name']));

        if ($resumingUnverified) {
            $user = $existingUnverified;
            $user->name = $cleanName;
            if (! empty($validated['firebase_uid'])) {
                $user->firebase_uid = $validated['firebase_uid'];
            }
            $user->save();
        } else {
            $user = User::create([
                'name' => $cleanName,
                'email' => $validated['email'],
                'password' => Hash::make($validated['password']),
                'firebase_uid' => $validated['firebase_uid'] ?? null,
                'role' => User::ROLE_USER,
                'subscription_plan' => User::SUBSCRIPTION_FREE,
                'vehicle_limit' => User::VEHICLE_LIMIT_FREE,
                'is_active' => true,
                'email_verified_at' => null,
            ]);
        }

        /** @var \App\Services\OtpService $otpService */
        $otpService = app(\App\Services\OtpService::class);
        $otpResult = $otpService->generateOtp($user->email, \App\Services\OtpService::PURPOSE_REGISTRATION);

        // A resumed registration that is still inside the resend cooldown
        // already has a valid code in the user's inbox: not a failure.
        $cooldownOnly = $resumingUnverified && isset($otpResult['cooldown_seconds']);

        if (! ($otpResult['success'] ?? false) && ! $cooldownOnly) {
            Log::warning('[AuthController] Failed to dispatch registration OTP email', [
                'user_id' => $user->id,
                'resumed' => $resumingUnverified,
            ]);

            // Only roll back accounts created by THIS request.
            if (! $resumingUnverified) {
                $user->delete();
            }

            return response()->json([
                'status' => 'error',
                'message' => $otpResult['message'] ?? 'Failed to send verification email. Please try again.',
            ], 400);
        }

        // Idempotent: repeated submissions never create duplicate consent rows.
        // The account stays unverified until the OTP is confirmed.
        \App\Models\UserConsent::recordCurrentVersions($user, \App\Models\UserConsent::SOURCE_REGISTRATION);

        return response()->json([
            'status' => 'success',
            'message' => 'Account created successfully. A 6-digit verification code has been sent to your email.',
            'data' => [
                'user' => $user,
                'requires_otp' => true,
                'email' => $user->email,
                'cooldown_seconds' => $otpResult['cooldown_seconds'] ?? 60,
                'expires_in_seconds' => $otpResult['expires_in_seconds'] ?? 600,
                'token' => null,
            ],
        ], $resumingUnverified ? 200 : 201);
    }

    /**
     * Login an existing user.
     */
    public function login(Request $request): JsonResponse
    {
        $normalizedEmail = strtolower(trim((string) $request->input('email')));
        if ($normalizedEmail !== '') {
            $request->merge(['email' => $normalizedEmail]);
        }

        $validated = $request->validate([
            'email' => [
                'required',
                'email',
                'max:254',
            ],

            'password' => [
                'required',
                'string',
                'max:72',
            ],
        ]);

        $user = User::where(
            'email',
            $validated['email']
        )->first();

        if ($user && ! $user->is_active && Hash::check($validated['password'], $user->password)) {
            // Only the real owner (correct password) learns the account is suspended.
            return response()->json([
                'status' => 'error',
                'code' => 'account_suspended',
                'message' => 'Your account has been suspended. Please contact support.',
            ], 403);
        }

        if (
            !$user ||
            !Hash::check($validated['password'], $user->password) ||
            ! $user->is_active
        ) {
            throw ValidationException::withMessages([
                'email' => [
                    'The provided credentials are incorrect or the account is disabled.',
                ],
            ]);
        }

        // Email verification is owned by the OTP service. An account created
        // through the OTP registration flow whose email was never verified
        // (it still has an unverified registration code on file) must not
        // receive an API token: send a fresh code and tell the client to
        // continue at OTP verification. Legacy accounts that pre-date the OTP
        // flow have no such record and keep logging in normally.
        $awaitingRegistrationOtp = $user->role === User::ROLE_USER
            && ! $user->email_verified_at
            && \App\Models\OtpCode::where('email', strtolower($user->email))
                ->where('purpose', \App\Services\OtpService::PURPOSE_REGISTRATION)
                ->whereNull('verified_at')
                ->exists();

        if ($awaitingRegistrationOtp) {
            /** @var \App\Services\OtpService $otpService */
            $otpService = app(\App\Services\OtpService::class);
            $otpResult = $otpService->generateOtp($user->email, \App\Services\OtpService::PURPOSE_REGISTRATION);

            return response()->json([
                'status' => 'error',
                'code' => 'email_not_verified',
                'message' => 'Please verify your email address to continue. We sent you a verification code.',
                'data' => [
                    'requires_otp' => true,
                    'email' => $user->email,
                    'cooldown_seconds' => $otpResult['cooldown_seconds'] ?? 60,
                    'expires_in_seconds' => $otpResult['expires_in_seconds'] ?? 600,
                ],
            ], 403);
        }

        $token = $user->createToken(
            'vehicare-mobile'
        )->plainTextToken;

        return response()->json([
            'status' => 'success',
            'message' => 'Login successful.',
            'data' => [
                'user' => $user,
                'token' => $token,
            ],
        ]);
    }

    /**
     * Handle Google login / create a Google user placeholder.
     */
    public function googleLogin(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_token' => ['required', 'string'],
        ]);

        $idToken = $validated['id_token'];

        $firebaseAccount = $this->verifyFirebaseIdToken($idToken);
        $firebaseUid = $firebaseAccount['localId'] ?? null;
        $email = $firebaseAccount['email'] ?? null;
        $name = $firebaseAccount['displayName'] ?? 'Google User';
        $avatar = $firebaseAccount['photoUrl'] ?? null;
        $emailVerified = (bool) ($firebaseAccount['emailVerified'] ?? false);

        if (!$firebaseUid) {
            throw ValidationException::withMessages([
                'id_token' => ['The provided Firebase ID token could not be verified.'],
            ]);
        }

        if (! $email || ! $emailVerified) {
            throw ValidationException::withMessages([
                'id_token' => ['Google account email must be verified.'],
            ]);
        }

        $resolvedEmail = $email ?: "{$firebaseUid}@vehicare.local";

        Log::info('Google auth verification', [
            'uid_present' => !empty($firebaseUid),
            'email_present' => !empty($resolvedEmail),
            'email_verified' => $emailVerified,
        ]);

        $user = User::where('firebase_uid', $firebaseUid)
            ->orWhere('email', $resolvedEmail)
            ->first();

        if (!$user) {
            throw ValidationException::withMessages([
                'id_token' => ['No VehiCare account is linked to this Google account. Please create an account first.'],
            ]);
        }

        if (! $user->is_active) {
            throw ValidationException::withMessages([
                'id_token' => ['This account has been disabled.'],
            ]);
        }

        if (! $user->email_verified_at) {
            // Google has proven ownership of this email. An unverified password account on the
            // same email may have been created by someone else: verify it for the real owner and
            // invalidate that password and any tokens issued with it.
            $pendingRegistration = \App\Models\OtpCode::where('email', strtolower($user->email))
                ->where('purpose', \App\Services\OtpService::PURPOSE_REGISTRATION)
                ->whereNull('verified_at');
            if ($pendingRegistration->exists()) {
                $user->password = Hash::make(Str::random(40));
                $user->tokens()->delete();
                $pendingRegistration->delete();
            }
            $user->email_verified_at = now();
        }

        $user->firebase_uid = $user->firebase_uid ?? $firebaseUid;
        if (
            Schema::hasColumn('users', 'auth_provider')
            && (empty($user->auth_provider) || $this->isFirebaseGoogleOnlyAccount($firebaseAccount))
        ) {
            $user->auth_provider = 'google';
        }
        $user->avatar = $avatar ?? $user->avatar;
        $user->name = $user->name ?: $name;
        $user->save();

        $token = $user->createToken('vehicare-mobile')->plainTextToken;

        return response()->json([
            'status' => 'success',
            'message' => 'Google login successful.',
            'data' => [
                'user' => $user,
                'token' => $token,
            ],
        ]);
    }

    public function googleRegister(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_token' => ['required', 'string'],
            'accepted_terms' => ['required', 'accepted'],
            'terms_version' => ['required', 'string', 'max:32'],
            'privacy_version' => ['required', 'string', 'max:32'],
        ], [
            'accepted_terms.required' => 'You must agree to the Terms and Conditions and acknowledge the Privacy Policy to create an account.',
            'accepted_terms.accepted' => 'You must agree to the Terms and Conditions and acknowledge the Privacy Policy to create an account.',
        ]);

        if (
            $validated['terms_version'] !== (string) config('legal.terms_version')
            || $validated['privacy_version'] !== (string) config('legal.privacy_version')
        ) {
            return response()->json([
                'status' => 'error',
                'code' => 'policy_version_mismatch',
                'message' => 'The Terms and Privacy Policy have been updated. Please review the latest versions and try again.',
            ], 409);
        }

        $idToken = $validated['id_token'];

        $firebaseAccount = $this->verifyFirebaseIdToken($idToken);
        $firebaseUid = $firebaseAccount['localId'] ?? null;
        $email = $firebaseAccount['email'] ?? null;
        $name = $firebaseAccount['displayName'] ?? 'Google User';
        $avatar = $firebaseAccount['photoUrl'] ?? null;
        $emailVerified = (bool) ($firebaseAccount['emailVerified'] ?? false);

        if (!$firebaseUid) {
            throw ValidationException::withMessages([
                'id_token' => ['The provided Firebase ID token could not be verified.'],
            ]);
        }

        if (! $email || ! $emailVerified) {
            throw ValidationException::withMessages([
                'id_token' => ['Google account email must be verified.'],
            ]);
        }

        $resolvedEmail = $email ?: "{$firebaseUid}@vehicare.local";

        $user = User::where('firebase_uid', $firebaseUid)
            ->orWhere('email', $resolvedEmail)
            ->first();

        if ($user) {
            throw ValidationException::withMessages([
                'id_token' => ['This Google account is already registered. Please sign in instead.'],
            ]);
        }

        $googleUserAttributes = [
            'name' => $name,
            'email' => $resolvedEmail,
            'password' => Hash::make(Str::random(24)),
            'firebase_uid' => $firebaseUid,
            'avatar' => $avatar,
            'role' => User::ROLE_USER,
            'subscription_plan' => User::SUBSCRIPTION_FREE,
            'vehicle_limit' => User::VEHICLE_LIMIT_FREE,
            'is_active' => true,
            'email_verified_at' => $emailVerified ? now() : null,
        ];
        if (Schema::hasColumn('users', 'auth_provider')) {
            $googleUserAttributes['auth_provider'] = 'google';
        }
        $user = User::create($googleUserAttributes);

        \App\Models\UserConsent::recordCurrentVersions($user, \App\Models\UserConsent::SOURCE_REGISTRATION);

        $token = $user->createToken('vehicare-mobile')->plainTextToken;

        return response()->json([
            'status' => 'success',
            'message' => 'Google registration successful.',
            'data' => [
                'user' => $user,
                'token' => $token,
            ],
        ], 201);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'avatar' => ['sometimes', 'nullable', 'string', 'max:2048'],
            'phone_number' => ['sometimes', 'nullable', 'string', 'max:32'],
        ]);

        if (array_key_exists('name', $validated) && $validated['name'] !== null) {
            $user->name = $validated['name'];
        }

        if (array_key_exists('avatar', $validated)) {
            $rawAvatar = $validated['avatar'] !== null ? trim((string) $validated['avatar']) : null;
            if ($rawAvatar !== null && $rawAvatar !== '') {
                $isAllowedAvatar = str_starts_with($rawAvatar, 'avatar:')
                    || str_starts_with($rawAvatar, 'data:image/')
                    || (bool) preg_match('#^https?://#i', $rawAvatar)
                    || str_starts_with(ltrim($rawAvatar, '/'), "avatars/{$user->id}/")
                    || str_starts_with(ltrim($rawAvatar, '/'), "storage/avatars/{$user->id}/");

                if (! $isAllowedAvatar) {
                    throw ValidationException::withMessages([
                        'avatar' => ['Invalid avatar format or path.'],
                    ]);
                }
            }
            $user->avatar = $rawAvatar !== '' ? $rawAvatar : null;
        }

        if (array_key_exists('phone_number', $validated)) {
            $rawPhone = $validated['phone_number'];
            if ($rawPhone !== null && trim((string) $rawPhone) !== '') {
                $cleanedPhone = preg_replace('/[\s\-()]/', '', trim((string) $rawPhone));
                if (! preg_match('/^(09|\+639|639)\d{9}$/', $cleanedPhone)) {
                    throw ValidationException::withMessages([
                        'phone_number' => ['Please enter a valid Philippine mobile number (e.g., 09171234567 or +639171234567).'],
                    ]);
                }

                // Normalize 639XXXXXXXXX to +639XXXXXXXXX
                if (str_starts_with($cleanedPhone, '639')) {
                    $cleanedPhone = '+' . $cleanedPhone;
                }

                $user->phone_number = $cleanedPhone;
            } else {
                $user->phone_number = null;
            }
        }

        $user->save();

        return response()->json([
            'status' => 'success',
            'message' => 'Profile updated successfully.',
            'data' => ['user' => $user],
        ]);
    }

    /** Set a password for a Google-linked account without requiring an old password. */
    public function setGooglePassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'password' => [
                'required',
                'string',
                'min:8',
                'max:72',
                'confirmed',
                'regex:/[A-Z]/',
                'regex:/[a-z]/',
                'regex:/[0-9]/',
                'regex:/[^A-Za-z0-9]/',
            ],
        ]);
        $user = $request->user();

        if ($user->auth_provider !== 'google') {
            return response()->json([
                'message' => 'This endpoint is only available for Google-linked accounts.',
            ], 403);
        }

        $firebaseResult = app(FirebaseService::class)->updateUserPassword($user, $validated['password']);
        if (! ($firebaseResult['success'] ?? false)) {
            Log::error('[AuthController] Failed to update Google-linked Firebase password', [
                'user_id' => $user->id,
                'error' => $firebaseResult['message'] ?? 'Unknown error',
            ]);
            return response()->json(['message' => 'Unable to update authentication credentials. Please try again later.'], 500);
        }

        $user->password = Hash::make($validated['password']);
        $user->save();

        return response()->json(['success' => true, 'message' => 'Password updated successfully.']);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => [
                'required',
                'string',
                'min:8',
                'max:72',
                'confirmed',
                'regex:/[A-Z]/',
                'regex:/[a-z]/',
                'regex:/[0-9]/',
                'regex:/[^A-Za-z0-9]/',
            ],
        ]);

        $user = $request->user();

        if (! Hash::check($validated['current_password'], (string) $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Your current password is incorrect.'],
            ]);
        }

        if ($validated['current_password'] === $validated['password']) {
            throw ValidationException::withMessages([
                'password' => ['Your new password must be different from your current password.'],
            ]);
        }

        $user->password = Hash::make($validated['password']);
        $user->save();

        // Best-effort Firebase password sync for Firebase-linked accounts
        if (! empty($user->firebase_uid)) {
            try {
                app(FirebaseService::class)->updateUserPassword($user, $validated['password']);
            } catch (\Throwable $e) {
                Log::warning('[AuthController] Firebase password sync skipped on changePassword', [
                    'user_id' => $user->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        // Revoke other active tokens while preserving the current session token
        $currentTokenId = $user->currentAccessToken()?->id;
        if ($currentTokenId) {
            $user->tokens()->where('id', '!=', $currentTokenId)->delete();
        }

        return response()->json([
            'success' => true,
            'message' => 'Password changed successfully.',
        ]);
    }

    private function verifyFirebaseIdToken(string $idToken): array
    {
        $apiKey = config('services.firebase.api_key')
            ?: env('FIREBASE_WEB_API_KEY')
            ?: env('FIREBASE_API_KEY')
            ?: env('GOOGLE_API_KEY');

        if (!$apiKey) {
            throw ValidationException::withMessages([
                'id_token' => ['Firebase server API key is not configured.'],
            ]);
        }

        $response = Http::post(
            "https://www.googleapis.com/identitytoolkit/v3/relyingparty/getAccountInfo?key={$apiKey}",
            [
                'idToken' => $idToken,
            ]
        );

        if (!$response->ok()) {
            throw ValidationException::withMessages([
                'id_token' => ['The provided Firebase ID token could not be verified.'],
            ]);
        }

        $payload = $response->json();
        $account = $payload['users'][0] ?? null;

        if (!$account) {
            throw ValidationException::withMessages([
                'id_token' => ['The provided Firebase ID token could not be verified.'],
            ]);
        }

        return $account;
    }

    /**
     * Check whether a verified Firebase account payload represents a Google-only user
     * (has google.com linked and no email/password provider).
     */
    private function isFirebaseGoogleOnlyAccount(array $firebaseAccount): bool
    {
        $providers = $firebaseAccount['providerUserInfo'] ?? [];
        if (! is_array($providers)) {
            return false;
        }

        $providerIds = array_map(
            static fn ($entry) => strtolower((string) ($entry['providerId'] ?? '')),
            $providers
        );

        return in_array('google.com', $providerIds, true)
            && ! in_array('password', $providerIds, true);
    }

    /**
     * Get current user profile with subscription status evaluation.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user) {
            $user->checkSubscriptionStatus();
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'user' => $user,
            ],
        ]);
    }

    /**
     * Logout the current user.
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()
            ->currentAccessToken()
            ?->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Logged out successfully.',
        ]);
    }

    /**
     * Permanently delete the authenticated user's account and personal data.
     */
    public function destroyAccount(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthenticated.',
            ], 401);
        }

        if (
            $user->isAdmin()
            || strtolower((string) $user->email) === strtolower(User::protectedAdminEmail())
        ) {
            return response()->json([
                'status' => 'error',
                'message' => 'Administrator accounts cannot be deleted from the mobile app.',
            ], 403);
        }

        $isGoogleAccount = strtolower((string) ($user->auth_provider ?? 'email')) === 'google';

        // Legacy Google-only accounts created before auth_provider existed may still have
        // auth_provider = 'email'. Allow a verified Firebase ID token proving this user
        // has only Google sign-in (no password provider) to delete without a password.
        $idToken = trim((string) $request->input('id_token', ''));
        if (! $isGoogleAccount && $idToken !== '') {
            try {
                $firebaseAccount = $this->verifyFirebaseIdToken($idToken);
                $tokenUid = (string) ($firebaseAccount['localId'] ?? '');
                $tokenEmail = strtolower((string) ($firebaseAccount['email'] ?? ''));
                $matchesUser = ($tokenUid !== '' && ! empty($user->firebase_uid) && $tokenUid === (string) $user->firebase_uid)
                    || ($tokenEmail !== '' && (bool) ($firebaseAccount['emailVerified'] ?? false) && $tokenEmail === strtolower((string) $user->email));

                if ($matchesUser && $this->isFirebaseGoogleOnlyAccount($firebaseAccount)) {
                    $isGoogleAccount = true;
                }
            } catch (\Throwable $e) {
                Log::warning('[AuthController] Firebase token check during destroyAccount failed', [
                    'user_id' => $user->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        $rules = [
            'confirmation' => ['required', 'string'],
            'password' => $isGoogleAccount ? ['nullable', 'string'] : ['required', 'string'],
        ];

        $validated = $request->validate($rules, [
            'confirmation.required' => 'Please type DELETE to confirm permanent account deletion.',
            'password.required' => 'Please enter your current password to confirm account deletion.',
        ]);

        if (strtoupper(trim((string) $validated['confirmation'])) !== 'DELETE') {
            throw ValidationException::withMessages([
                'confirmation' => ['Please type DELETE to confirm permanent account deletion.'],
            ]);
        }

        if (! $isGoogleAccount) {
            if (! Hash::check((string) ($validated['password'] ?? ''), (string) $user->password)) {
                throw ValidationException::withMessages([
                    'password' => ['The password you entered is incorrect.'],
                ]);
            }
        } elseif (! empty($validated['password'])) {
            if (! Hash::check((string) $validated['password'], (string) $user->password)) {
                throw ValidationException::withMessages([
                    'password' => ['The password you entered is incorrect.'],
                ]);
            }
        }

        $userSnapshot = $user->replicate();
        $userSnapshot->id = $user->id;
        $userId = $user->id;
        $userEmail = (string) $user->email;
        $lowerEmail = strtolower($userEmail);

        // Collect uploaded diagnostic media paths before deleting database records.
        $publicFilesToDelete = [];

        if (Schema::hasTable('diagnostics')) {
            $diagnosticRows = DB::table('diagnostics')
                ->where('user_id', $userId)
                ->get(['id', 'image_path']);

            $diagnosticIds = [];
            foreach ($diagnosticRows as $row) {
                $diagnosticIds[] = $row->id;
                $resolved = $this->resolvePublicDiskPath($row->image_path ?? null);
                if ($resolved !== null) {
                    $publicFilesToDelete[] = $resolved;
                }
            }

            if (! empty($diagnosticIds) && Schema::hasTable('diagnostic_media')) {
                $mediaRows = DB::table('diagnostic_media')
                    ->whereIn('diagnostic_id', $diagnosticIds)
                    ->get(['storage_path', 'url']);

                foreach ($mediaRows as $media) {
                    $resolvedPath = $this->resolvePublicDiskPath($media->storage_path ?? null);
                    if ($resolvedPath !== null) {
                        $publicFilesToDelete[] = $resolvedPath;
                    }
                    $resolvedUrl = $this->resolvePublicDiskPath($media->url ?? null);
                    if ($resolvedUrl !== null) {
                        $publicFilesToDelete[] = $resolvedUrl;
                    }
                }
            }
        }

        $avatarDiskPath = $this->resolvePublicDiskPath($user->avatar ?? null);
        if ($avatarDiskPath !== null && str_starts_with($avatarDiskPath, "avatars/{$userId}/")) {
            $publicFilesToDelete[] = $avatarDiskPath;
        }

        DB::transaction(function () use ($userId, $userEmail, $lowerEmail) {
            $lockedUser = User::lockForUpdate()->find($userId);
            if (! $lockedUser) {
                return;
            }

            // Clear active vehicle pointer first to avoid circular foreign-key checks.
            if (Schema::hasColumn('users', 'active_vehicle_id') && $lockedUser->active_vehicle_id !== null) {
                $lockedUser->active_vehicle_id = null;
                $lockedUser->save();
            }

            // Revoke all Sanctum API tokens immediately.
            $lockedUser->tokens()->delete();

            // Delete records in tables with restrictOnDelete, nullOnDelete, or polymorphic/email links.
            $userIdTables = [
                'manual_premium_grants',
                'announcement_recipients',
                'announcement_deliveries',
                'diagnostics',
                'ai_usage_logs',
                'feedback_submissions',
                'user_notification_preferences',
                'chat_sessions',
                'maintenance_records',
                'repair_records',
                'vehicle_correction_requests',
                'service_referrals',
                'payments',
                'user_consents',
                'vehicles',
                'sessions',
            ];

            foreach ($userIdTables as $table) {
                if (Schema::hasTable($table) && Schema::hasColumn($table, 'user_id')) {
                    DB::table($table)->where('user_id', $userId)->delete();
                }
            }

            if (Schema::hasTable('notifications')) {
                DB::table('notifications')
                    ->where('notifiable_type', User::class)
                    ->where('notifiable_id', $userId)
                    ->delete();
            }

            if (Schema::hasTable('otp_codes')) {
                DB::table('otp_codes')
                    ->whereIn('email', array_values(array_unique([$userEmail, $lowerEmail])))
                    ->delete();
            }

            if (Schema::hasTable('password_reset_tokens')) {
                DB::table('password_reset_tokens')
                    ->whereIn('email', array_values(array_unique([$userEmail, $lowerEmail])))
                    ->delete();
            }

            $lockedUser->delete();
        }, 3);

        // Best-effort cleanup of stored files on public disk.
        foreach (array_values(array_unique($publicFilesToDelete)) as $diskPath) {
            try {
                if (Storage::disk('public')->exists($diskPath)) {
                    Storage::disk('public')->delete($diskPath);
                }
            } catch (\Throwable $e) {
                Log::warning('[AuthController] Failed to delete user media file during account deletion', [
                    'user_id' => $userId,
                    'path' => $diskPath,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        // Best-effort Firebase Authentication cleanup.
        try {
            app(FirebaseService::class)->deleteUser($userSnapshot);
        } catch (\Throwable $e) {
            Log::warning('[AuthController] Firebase user cleanup error during account deletion', [
                'user_id' => $userId,
                'error' => $e->getMessage(),
            ]);
        }

        Log::info('[AuthController] User account permanently deleted via self-service request', [
            'user_id' => $userId,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Your account and associated personal data have been permanently deleted.',
        ]);
    }

    /**
     * Normalize a stored relative path or /storage/ URL to a public disk path.
     */
    private function resolvePublicDiskPath(?string $pathOrUrl): ?string
    {
        if ($pathOrUrl === null) {
            return null;
        }

        $trimmed = trim($pathOrUrl);
        if ($trimmed === '' || str_starts_with($trimmed, 'avatar:') || str_starts_with($trimmed, 'data:')) {
            return null;
        }

        $path = $trimmed;
        if (preg_match('#^https?://#i', $trimmed)) {
            $parsedPath = parse_url($trimmed, PHP_URL_PATH);
            if (! is_string($parsedPath) || ! str_contains($parsedPath, '/storage/')) {
                return null;
            }
            $path = substr($parsedPath, strpos($parsedPath, '/storage/') + strlen('/storage/'));
        } else {
            $path = ltrim($path, '/');
            if (str_starts_with($path, 'storage/')) {
                $path = substr($path, strlen('storage/'));
            }
        }

        $path = ltrim($path, '/');
        if ($path === '' || str_contains($path, '..')) {
            return null;
        }

        return $path;
    }
}
