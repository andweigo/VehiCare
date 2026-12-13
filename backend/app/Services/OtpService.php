<?php

namespace App\Services;

use App\Mail\VerificationCodeMail;
use App\Models\OtpCode;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;

class OtpService
{
    public const PURPOSE_REGISTRATION = 'registration';
    public const PURPOSE_PASSWORD_RESET = 'password_reset';
    public const OTP_EXPIRY_MINUTES = 10;

    /**
     * Generate and dispatch a 6-digit OTP code to specified email.
     */
    public function generateOtp(string $email, string $purpose = self::PURPOSE_REGISTRATION): array
    {
        $normalizedEmail = strtolower(trim($email));

        if (! in_array($purpose, [self::PURPOSE_REGISTRATION, self::PURPOSE_PASSWORD_RESET], true)) {
            return [
                'success' => false,
                'message' => 'Invalid OTP verification purpose.',
            ];
        }

        // Check 60-second resend cooldown
        $latestOtp = OtpCode::where('email', $normalizedEmail)
            ->where('purpose', $purpose)
            ->whereNull('verified_at')
            ->orderByDesc('id')
            ->first();

        if ($latestOtp && $latestOtp->created_at) {
            // Subtract timestamps explicitly: Carbon 3's diffInSeconds is signed
            // when the supplied date is in the past.
            $secondsSinceCreation = max(0, now()->getTimestamp() - $latestOtp->created_at->getTimestamp());
            $cooldownRemaining = max(0, 60 - $secondsSinceCreation);
            if ($cooldownRemaining > 0) {
                return [
                    'success' => false,
                    'message' => "Please wait {$cooldownRemaining} seconds before requesting a new code.",
                    'cooldown_seconds' => $cooldownRemaining,
                ];
            }
        }

        // Per-email daily cap: the per-IP route throttle alone lets rotating IPs keep minting codes.
        $dailyKey = 'otp-daily:' . $purpose . ':' . hash('sha256', $normalizedEmail);
        if (RateLimiter::tooManyAttempts($dailyKey, 10)) {
            return [
                'success' => false,
                'message' => 'Too many verification codes were requested for this email today. Please try again tomorrow.',
            ];
        }
        RateLimiter::hit($dailyKey, 86400);

        // Invalidate previous OTP codes for email + purpose
        // For password_reset, also clear abandoned verified OTPs so a new code isn't shadowed.
        $invalidateQuery = OtpCode::where('email', $normalizedEmail)
            ->where('purpose', $purpose);
        if ($purpose !== 'password_reset') {
            $invalidateQuery->whereNull('verified_at');
        }
        $invalidateQuery->delete();

        // Generate 6-digit numeric OTP
        $rawCode = (string) random_int(100000, 999999);
        $codeHash = Hash::make($rawCode);
        $expiresAt = now()->addMinutes(self::OTP_EXPIRY_MINUTES);

        $otpRecord = OtpCode::create([
            'email' => $normalizedEmail,
            'code_hash' => $codeHash,
            'purpose' => $purpose,
            'expires_at' => $expiresAt,
            'attempts' => 0,
            'verified_at' => null,
        ]);

        $mailSent = false;
        $lastError = null;

        // 1. If BREVO_API_KEY is configured, send via Brevo HTTPS API (Port 443, never blocked by Render)
        $brevoApiKey = config('services.brevo.key');
        if (! empty($brevoApiKey)) {
            try {
                $fromAddress = config('mail.from.address', 'vehicare0@gmail.com');
                $fromName = config('mail.from.name', 'VehiCare');
                $subject = $purpose === self::PURPOSE_PASSWORD_RESET ? 'VehiCare Password Reset Code' : 'VehiCare Email Verification Code';
                $htmlContent = (new VerificationCodeMail($rawCode, $purpose))->render();

                $response = Http::withHeaders([
                    'api-key' => $brevoApiKey,
                    'Content-Type' => 'application/json',
                    'Accept' => 'application/json',
                ])->timeout(8)->post('https://api.brevo.com/v3/smtp/email', [
                    'sender' => [
                        'name' => $fromName,
                        'email' => $fromAddress,
                    ],
                    'to' => [
                        ['email' => $normalizedEmail],
                    ],
                    'subject' => $subject,
                    'htmlContent' => $htmlContent,
                ]);

                if ($response->successful()) {
                    $mailSent = true;
                    Log::info('[OtpService] Sent OTP email via Brevo HTTPS API successfully', [
                        'email' => $normalizedEmail,
                        'purpose' => $purpose,
                    ]);
                } else {
                    $lastError = 'Brevo API error (' . $response->status() . '): ' . $response->body();
                    Log::warning('[OtpService] Brevo API error, falling back to standard mailer', [
                        'response' => $response->body(),
                    ]);
                }
            } catch (\Throwable $e) {
                $lastError = 'Brevo API exception: ' . $e->getMessage();
                Log::warning('[OtpService] Brevo API exception, falling back to standard mailer', [
                    'error' => $e->getMessage(),
                ]);
            }
        }

        // 2. Standard Laravel Mailer (SMTP / TLS / SSL)
        if (! $mailSent) {
            try {
                Mail::to($normalizedEmail)->send(new VerificationCodeMail($rawCode, $purpose));
                $mailSent = true;

                Log::info('[OtpService] Sent OTP email via standard mailer successfully', [
                    'email' => $normalizedEmail,
                    'purpose' => $purpose,
                ]);
            } catch (\Throwable $e) {
                $lastError = $e->getMessage();
                Log::error('[OtpService] Failed to send OTP email via standard mailer', [
                    'email' => $normalizedEmail,
                    'purpose' => $purpose,
                    'error' => $lastError,
                ]);
            }
        }

        if ($mailSent) {
            return [
                'success' => true,
                'message' => 'Verification code sent successfully.',
                'cooldown_seconds' => 60,
                'expires_in_seconds' => self::OTP_EXPIRY_MINUTES * 60,
            ];
        }

        // A failed delivery must not block retries, but the row must stay: login treats an
        // unverified registration code on file as "email not verified yet". Expire it and
        // backdate it past the resend cooldown instead of deleting it.
        $otpRecord->forceFill([
            'expires_at' => now(),
            'created_at' => now()->subSeconds(61),
        ])->save();

        return [
            'success' => false,
            'message' => 'We could not send the verification email right now. Please try again in a moment.',
        ];
    }

    /**
     * Verify an OTP code.
     */
    public function verifyOtp(string $email, string $purpose, string $code): array
    {
        $normalizedEmail = strtolower(trim($email));
        $submittedCode = trim((string) $code);

        $otpRecord = OtpCode::where('email', $normalizedEmail)
            ->where('purpose', $purpose)
            ->orderByDesc('id')
            ->first();

        if (! $otpRecord) {
            return [
                'success' => false,
                'message' => 'No active verification code found. Please request a new code.',
            ];
        }

        // Idempotent verification: if this code was already verified recently
        // (e.g. the first response was lost to a network failure) the SAME code
        // must be presented again. A different/missing code never succeeds.
        if ($otpRecord->isVerified()) {
            $withinWindow = $otpRecord->updated_at && $otpRecord->updated_at->gt(now()->subMinutes(15));

            if ($withinWindow && Hash::check($submittedCode, $otpRecord->code_hash)) {
                return $this->buildVerifiedResult($normalizedEmail, $purpose);
            }

            return [
                'success' => false,
                'message' => $withinWindow
                    ? 'The verification code is incorrect.'
                    : 'This verification code has already been used. Please request a new code.',
            ];
        }

        if ($otpRecord->isExpired()) {
            return [
                'success' => false,
                'message' => 'The verification code has expired. Please request a new code.',
            ];
        }

        if ($otpRecord->attempts >= 5) {
            return [
                'success' => false,
                'message' => 'Maximum verification attempts reached. Please request a new code.',
            ];
        }

        // Increment attempts count
        $otpRecord->increment('attempts');

        // Check OTP Hash match
        if (! Hash::check($submittedCode, $otpRecord->code_hash)) {
            $remaining = 5 - $otpRecord->attempts;
            $attemptsNotice = $remaining > 0 ? " ({$remaining} attempts remaining)" : '';
            return [
                'success' => false,
                'message' => "The verification code is incorrect.{$attemptsNotice}",
            ];
        }

        // Mark OTP as verified and allow a 15-minute window for subsequent actions (e.g. password reset)
        $otpRecord->update([
            'verified_at' => now(),
            'expires_at' => now()->addMinutes(15),
        ]);

        return $this->buildVerifiedResult($normalizedEmail, $purpose);
    }

    /**
     * Result payload for a successfully verified code. For registration this
     * marks the account verified in the database (the authoritative record)
     * and issues the first API token.
     */
    private function buildVerifiedResult(string $normalizedEmail, string $purpose): array
    {
        // If registration verification, mark user as verified in DB
        $user = null;
        $token = null;
        if ($purpose === self::PURPOSE_REGISTRATION) {
            $user = User::where('email', $normalizedEmail)->first();
            if ($user) {
                if (! $user->email_verified_at) {
                    $user->email_verified_at = now();
                    $user->save();
                }
                $token = $user->createToken('vehicare-mobile')->plainTextToken;
            }
        }

        return [
            'success' => true,
            'message' => 'Verification code verified successfully.',
            'user' => $user ? $user->fresh() : null,
            'token' => $token,
            'data' => [
                'user' => $user ? $user->fresh() : null,
                'token' => $token,
            ],
        ];
    }

    /**
     * Resend an OTP code with cooldown enforcement.
     */
    public function resendOtp(string $email, string $purpose): array
    {
        return $this->generateOtp($email, $purpose);
    }
}
