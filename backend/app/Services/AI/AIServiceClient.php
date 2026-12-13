<?php

namespace App\Services\AI;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class AIServiceClient
{
    protected string $baseUrl;
    protected string $secret;

    public function __construct()
    {
        $rawUrl = (string) config('services.ai_service.url', 'http://127.0.0.1:5000');
        $rawUrl = rtrim($rawUrl, '/');
        if (str_ends_with($rawUrl, '/api')) {
            $rawUrl = substr($rawUrl, 0, -4);
        }
        $this->baseUrl = $rawUrl;
        $this->secret = trim((string) config('services.ai_service.secret', ''));
    }

    /**
     * Send trusted AI diagnosis payload to Node.js microservice.
     */
    public function analyzeSymptoms(
        array $vehicleInfo,
        string $symptoms,
        ?string $mediaBase64 = null,
        ?string $mediaMime = null,
        string $inputType = 'text',
        array $history = [],
        ?string $requestId = null,
        ?int $userId = null,
        array $entitlements = [],
        array $historicalContext = [],
        array $diagnosticState = [],
        ?string $rootSymptom = null,
        ?string $analysisDepth = 'balanced',
        ?array $stepContext = null,
        array $garage = []
    ): array {
        if ($this->secret === '') {
            throw new AIServiceException(
                'AI_CONFIG_ERROR',
                'AI_SERVICE_SECRET must be configured before calling the AI service.',
                false,
                500
            );
        }

        $requestId = $requestId ?: ('req_' . bin2hex(random_bytes(8)));
        $history = $this->sanitizeHistory($history);

        $payload = [
            'request_id' => $requestId,
            'user_context' => [
                'id' => $userId,
                'guest_uuid' => request()?->header('X-Guest-UUID') ?: request()?->input('guest_uuid'),
                'language' => $vehicleInfo['preferred_language'] ?? 'en',
                'plan' => $entitlements['plan'] ?? 'free',
            ],
            'entitlements' => empty($entitlements) ? (object) [] : $entitlements,
            'historical_context' => empty($historicalContext) ? (object) [] : $historicalContext,
            'garage' => empty($garage) ? (object) [] : $garage,
            'diagnostic_state' => empty($diagnosticState) ? (object) ['assessments' => []] : $diagnosticState,

            'vehicle_context' => [
                'type' => $vehicleInfo['type'] ?? 'Vehicle',
                'brand' => $vehicleInfo['brand'] ?? 'Unknown',
                'model' => $vehicleInfo['model'] ?? 'Unknown',
                'year' => $vehicleInfo['year'] ?? 'Unknown',
                'model_number' => $vehicleInfo['model_number'] ?? null,
                'is_saved_vehicle' => $vehicleInfo['is_saved_vehicle'] ?? true,
                'target_vehicle_desc' => $vehicleInfo['target_vehicle_desc'] ?? null,
            ],
            'diagnosis' => [
                'symptoms' => $symptoms,
                'root_symptom' => $rootSymptom ?: ($vehicleInfo['root_symptom'] ?? $symptoms),
                'analysis_depth' => in_array(strtolower((string) $analysisDepth), ['quick', 'balanced', 'deep'], true)
                    ? strtolower((string) $analysisDepth)
                    : 'balanced',
                'input_type' => $inputType,
                'media_base64' => $mediaBase64,
                'media_mime' => $mediaMime ?: match (strtolower((string) $inputType)) {
                    'audio', 'voice' => 'audio/mp4',
                    'video' => 'video/mp4',
                    default => 'image/jpeg',
                },
                'history' => $history,
                'step_context' => !empty($stepContext) ? $stepContext : null,
            ],
        ];

        $endpoint = "{$this->baseUrl}/api/diagnosis";

        Log::info('[AIServiceClient] Sending request to Node.js AI Service', [
            'request_id' => $requestId,
            'has_media' => !empty($mediaBase64),
            'endpoint' => $endpoint,
        ]);

        try {
            $hasMedia = !empty($mediaBase64);
            $outboundTimeout = $hasMedia
                ? (int) config('services.ai_service.media_timeout', 85)
                : (int) config('services.ai_service.timeout', 55);
            $connectTimeout = (int) config('services.ai_service.connect_timeout', 15);
            $requestStartedAt = microtime(true);

            $response = Http::timeout($outboundTimeout)
                ->connectTimeout($connectTimeout)
                ->retry(2, 1500, function ($exception, $request) use ($requestStartedAt, $connectTimeout) {
                    if (!($exception instanceof \Illuminate\Http\Client\ConnectionException)) {
                        return false;
                    }
                    // Only retry fast connection establishment failures (e.g. cold start wakeup),
                    // never retry after a read timeout to prevent duplicate generation requests.
                    $elapsedSec = microtime(true) - $requestStartedAt;
                    return $elapsedSec < ($connectTimeout + 3);
                }, throw: false)
                ->withHeaders([
                    'Content-Type' => 'application/json',
                    'Authorization' => "Bearer {$this->secret}",
                    'X-Request-ID' => $requestId,
                ])
                ->post($endpoint, $payload);
        } catch (\Throwable $e) {
            Log::error('[AIServiceClient] HTTP Exception communicating with Node.js AI Service', [
                'request_id' => $requestId,
                'exception' => get_class($e),
                'message' => $e->getMessage(),
            ]);

            throw new AIServiceException(
                'AI_SERVICE_UNAVAILABLE',
                'The AI service is temporarily unavailable. Please try again.',
                true,
                503,
                $e
            );
        }

        $data = $response->json();
        if ($response->successful() && isset($data['success']) && $data['success'] && isset($data['diagnosis'])) {
            Log::info('[AIServiceClient] Received successful AI diagnosis from Node.js', [
                'request_id' => $requestId,
                'ai_source' => $data['ai_source'] ?? 'unknown',
                'model' => $data['model'] ?? 'unknown',
            ]);
            $data['diagnosis']['ai_source'] = $data['ai_source'] ?? 'gemini';
            return $data['diagnosis'];
        }

        $errorCode = data_get($data, 'error.code', 'AI_SERVICE_UNAVAILABLE');
        $message = data_get($data, 'error.message', 'The AI service could not complete the request. Please try again.');
        $details = data_get($data, 'error.details');
        $retryable = (bool) data_get($data, 'error.retryable', $response->serverError());
        $status = $response->status() >= 400 ? $response->status() : 502;

        Log::error('[AIServiceClient] Node.js AI Service returned error response', [
            'request_id' => $requestId,
            'status' => $response->status(),
            'error_code' => $errorCode,
            'retryable' => $retryable,
        ]);

        throw new AIServiceException(
            (string) $errorCode,
            (string) $message,
            $retryable,
            $status,
            null,
            is_array($details) ? $details : null
        );
    }

    /**
     * Validate whether a vehicle (especially a custom vehicle) actually exists via the AI microservice.
     */
    public function validateVehicle(
        string $vehicleType,
        string $brand,
        string $model,
        ?int $year = null,
        ?string $modelNumber = null
    ): ?array {
        if ($this->secret === '' || $this->baseUrl === '') {
            return null;
        }

        $requestId = 'vehval_' . bin2hex(random_bytes(6));
        $endpoint = "{$this->baseUrl}/api/validate-vehicle";

        try {
            $response = Http::timeout(16)
                ->connectTimeout(8)
                ->withHeaders([
                    'Content-Type' => 'application/json',
                    'Authorization' => "Bearer {$this->secret}",
                    'X-Request-ID' => $requestId,
                ])
                ->post($endpoint, [
                    'request_id' => $requestId,
                    'vehicle_type' => $vehicleType,
                    'brand' => $brand,
                    'model' => $model,
                    'year' => $year,
                    'model_number' => $modelNumber,
                ]);

            if ($response->successful()) {
                $json = $response->json();
                if (is_array($json) && is_array($json['validation'] ?? null)) {
                    return $json['validation'];
                }
            }

            Log::warning('[AIServiceClient] Vehicle validation returned non-success status', [
                'request_id' => $requestId,
                'status' => $response->status(),
            ]);
        } catch (\Throwable $e) {
            Log::warning('[AIServiceClient] Vehicle validation request failed', [
                'request_id' => $requestId,
                'exception' => get_class($e),
                'message' => $e->getMessage(),
            ]);
        }

        return null;
    }

    protected function sanitizeHistory(array $history): array
    {
        $sanitized = [];

        foreach ($history as $entry) {
            if (!is_array($entry)) {
                continue;
            }

            if (!is_string($entry['role'] ?? null)) {
                continue;
            }
            $role = strtolower(trim($entry['role']));
            if (!in_array($role, ['user', 'assistant'], true)) {
                continue;
            }

            $content = $entry['content'] ?? $entry['text'] ?? null;
            if (!is_string($content)) {
                continue;
            }

            $content = trim($content);
            if ($content === '') {
                continue;
            }

            $sanitized[] = [
                'role' => $role,
                'content' => function_exists('mb_substr') ? mb_substr($content, 0, 800) : substr($content, 0, 800),
            ];
        }

        return array_slice($sanitized, -6);
    }

    protected function safeStr($val, string $default = ''): string
    {
        if (is_string($val)) return $val;
        if (is_numeric($val) || is_bool($val)) return (string) $val;
        if (is_array($val)) {
            if (isset($val['name']) && is_string($val['name'])) return $val['name'];
            if (isset($val['brand']) && is_string($val['brand'])) return $val['brand'];
            if (isset($val['model']) && is_string($val['model'])) return $val['model'];
            $parts = array_filter($val, fn($v) => is_string($v) || is_numeric($v));
            if (!empty($parts)) return implode(' ', $parts);
            return json_encode($val);
        }
        return $default;
    }

}
