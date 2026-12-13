<?php

namespace App\Services;

use App\Models\VehicleBrand;
use App\Models\VehicleModel;
use App\Models\VehicleType;
use App\Models\VehicleYear;
use App\Services\AI\AIServiceClient;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;

class VehicleValidationService
{
    private const PLACEHOLDER_TERMS = [
        'test', 'testing', 'fake', 'asdf', 'asdfg', 'asdfgh', 'qwerty', 'qwert',
        'zxcv', 'zxcvb', 'none', 'null', 'undefined', 'n/a', 'na', 'unknown',
        'sample', 'example', 'dummy', 'foobar', 'foo', 'bar', 'blah', 'random',
        'anything', 'something', 'nothing', 'idk', 'hehe', 'haha', 'lol', 'lmao',
        'batman', 'batmobile', 'spaceship', 'unicorn', 'dragon', 'gundam',
    ];

    private const KNOWN_SHORT_BRANDS = [
        'mg', 'vw', 'gm', 'ktm', 'bmw', 'kia', 'byd', 'gac', 'gmc', 'sym',
        'tvs', 'jac', 'jmc', 'faw', 'ram', 'man', 'daf', 'maz', 'uaz', 'gaz',
        'bmc', 'bmx', 'gt', 'bh', 'kt',
    ];

    public function __construct(
        protected GeminiService $geminiService,
        protected NhtsaService $nhtsaService,
        protected ?AIServiceClient $aiServiceClient = null
    ) {
        $this->aiServiceClient = $aiServiceClient ?? app(AIServiceClient::class);
    }

    // Daily caps on Gemini-backed validation (cache misses only): protects the shared Gemini quota from scripted lookups.
    private const AI_DAILY_LIMIT_PER_CALLER = 30;
    private const AI_DAILY_LIMIT_GLOBAL = 300;

    /**
     * Reserve one AI validation call for today; false means skip AI and use the database fallback.
     */
    protected function reserveAiValidationBudget(): bool
    {
        $userId = request()?->user('sanctum')?->id;
        $caller = $userId ? 'user:' . $userId : 'ip:' . (request()?->ip() ?? 'unknown');
        $limits = [
            'vehicle-validation-ai:' . $caller => self::AI_DAILY_LIMIT_PER_CALLER,
            'vehicle-validation-ai:global' => self::AI_DAILY_LIMIT_GLOBAL,
        ];

        foreach ($limits as $key => $max) {
            if (RateLimiter::tooManyAttempts($key, $max)) {
                Log::warning('[VehicleValidationService] Daily AI validation limit reached', ['key' => $key]);
                return false;
            }
        }
        foreach (array_keys($limits) as $key) {
            RateLimiter::hit($key, 86400);
        }

        return true;
    }

    /**
     * Validate vehicle existence, type compatibility, and model-year consistency.
     */
    public function validateVehicle(array $params): array
    {
        $vehicleType = trim((string) ($params['vehicle_type'] ?? ''));
        $brand = trim((string) ($params['brand'] ?? $params['custom_brand'] ?? ''));
        $model = trim((string) ($params['model'] ?? $params['custom_model'] ?? ''));
        $yearRaw = $params['year'] ?? $params['custom_year'] ?? null;
        $year = (is_numeric($yearRaw) && (int)$yearRaw > 1900) ? (int)$yearRaw : null;
        $vinOrModelNumber = $params['vin'] ?? $params['model_number'] ?? null;
        $modelNumber = $vinOrModelNumber !== null ? strtoupper(trim((string)$vinOrModelNumber)) : null;

        $isBicycle = str_contains(strtolower($vehicleType), 'bicycle') || strtolower($vehicleType) === 'bike';
        if (!$isBicycle && $modelNumber !== null && $modelNumber !== '' && isset($params['vin']) && !preg_match('/^[A-HJ-NPR-Z0-9]{17}$/i', $modelNumber)) {
            return [
                'is_valid' => false,
                'vehicle_exists' => true,
                'brand_exists' => true,
                'model_exists' => true,
                'type_matches' => true,
                'issue_type' => 'invalid_vin',
                'status' => 'invalid_vin',
                'confidence' => 1.0,
                'vehicle_type' => $vehicleType,
                'brand' => $brand,
                'model' => $model,
                'requested_year' => $year,
                'year_valid' => true,
                'production_year_start' => null,
                'production_year_end' => null,
                'suggested_years' => [],
                'suggested_correction' => null,
                'reason' => 'Vehicle Identification Number (VIN) must be 17 alphanumeric characters (excluding I, O, and Q).',
            ];
        }

        if ($vehicleType === '' || $brand === '' || $model === '') {
            return [
                'is_valid' => false,
                'vehicle_exists' => false,
                'brand_exists' => $brand !== '',
                'model_exists' => $model !== '',
                'type_matches' => true,
                'issue_type' => $brand === '' ? 'nonexistent_brand' : 'nonexistent_model',
                'status' => 'invalid',
                'confidence' => 0.95,
                'vehicle_type' => $vehicleType,
                'brand' => $brand,
                'model' => $model,
                'requested_year' => $year,
                'year_valid' => true,
                'production_year_start' => null,
                'production_year_end' => null,
                'suggested_years' => [],
                'suggested_correction' => null,
                'reason' => 'Vehicle type, brand, and model are required for validation.',
            ];
        }

        // Tier 0: Fast deterministic filter for obvious gibberish / placeholders
        if ($obviousFailure = $this->detectObviousInvalidInput($brand, $model)) {
            return [
                'is_valid' => false,
                'vehicle_exists' => false,
                'brand_exists' => $obviousFailure['issue_type'] !== 'nonexistent_brand' && $obviousFailure['issue_type'] !== 'gibberish',
                'model_exists' => false,
                'type_matches' => true,
                'issue_type' => $obviousFailure['issue_type'],
                'status' => 'invalid',
                'confidence' => 0.99,
                'vehicle_type' => $vehicleType,
                'brand' => $brand,
                'model' => $model,
                'requested_year' => $year,
                'year_valid' => true,
                'production_year_start' => null,
                'production_year_end' => null,
                'suggested_years' => [],
                'suggested_correction' => null,
                'reason' => $obviousFailure['reason'],
            ];
        }

        // Cache Key for vehicle combination (v2 schema with existence fields)
        $cacheKey = 'vehicle_validation:v2:' . StrSlug($vehicleType) . ':' . StrSlug($brand) . ':' . StrSlug($model) . ':' . ($year ?? '0') . ':' . StrSlug($modelNumber ?? 'none');
        $cached = Cache::get($cacheKey);
        if (is_array($cached) && ($cached['status'] ?? '') !== 'validation_unavailable') {
            return $cached;
        }

        $result = $this->performValidation($vehicleType, $brand, $model, $year, $modelNumber);

        // Only cache definitive results — never cache transient AI outages for 7 days
        if (($result['status'] ?? '') !== 'validation_unavailable') {
            Cache::put($cacheKey, $result, now()->addDays(7));
        }

        return $result;
    }

    /**
     * Deterministic fast check for obvious gibberish, numeric-only brands, or placeholder words.
     */
    protected function detectObviousInvalidInput(string $brand, string $model): ?array
    {
        $cleanBrand = trim($brand);
        $cleanModel = trim($model);
        $lowerBrand = strtolower($cleanBrand);
        $lowerModel = strtolower($cleanModel);

        if (mb_strlen($cleanBrand) < 2) {
            return [
                'issue_type' => 'nonexistent_brand',
                'reason' => "\"{$cleanBrand}\" is not a recognized vehicle brand. Please enter a real manufacturer name.",
            ];
        }

        if (preg_match('/^[\d\W_]+$/u', $cleanBrand)) {
            return [
                'issue_type' => 'gibberish',
                'reason' => "\"{$cleanBrand}\" is not a valid vehicle brand. Please enter a real manufacturer name.",
            ];
        }

        if (preg_match('/^[\W_]+$/u', $cleanModel)) {
            return [
                'issue_type' => 'gibberish',
                'reason' => "\"{$cleanModel}\" is not a valid vehicle model name.",
            ];
        }

        if (in_array($lowerBrand, self::PLACEHOLDER_TERMS, true) || in_array($lowerModel, self::PLACEHOLDER_TERMS, true)) {
            return [
                'issue_type' => 'gibberish',
                'reason' => "\"{$cleanBrand} {$cleanModel}\" does not appear to be a real vehicle. Please enter an actual manufacturer and model.",
            ];
        }

        $compactBrand = preg_replace('/[\s-]+/', '', $lowerBrand) ?? $lowerBrand;
        $compactModel = preg_replace('/[\s-]+/', '', $lowerModel) ?? $lowerModel;

        $mashPatterns = [
            '/^(.)\1{2,}$/i',
            '/(?:qwerty|qwert|werty|asdfg|sdfgh|dfghj|fghjk|ghjkl|zxcvb|xcvbn|cvbnm|qazwsx|wsxedc)/i',
        ];

        foreach ($mashPatterns as $rx) {
            if (!in_array($compactBrand, self::KNOWN_SHORT_BRANDS, true) && preg_match($rx, $compactBrand)) {
                return [
                    'issue_type' => 'gibberish',
                    'reason' => "\"{$cleanBrand}\" does not appear to be a real vehicle brand. Please check the spelling.",
                ];
            }
            if (strlen($compactModel) >= 4 && preg_match($rx, $compactModel)) {
                return [
                    'issue_type' => 'gibberish',
                    'reason' => "\"{$cleanModel}\" does not appear to be a real vehicle model. Please check the spelling.",
                ];
            }
        }

        if (
            strlen($compactBrand) >= 6
            && preg_match('/^[bcdfghjklmnpqrstvwxz]+$/i', $compactBrand)
            && !in_array($compactBrand, self::KNOWN_SHORT_BRANDS, true)
        ) {
            return [
                'issue_type' => 'gibberish',
                'reason' => "\"{$cleanBrand}\" does not appear to be a real vehicle manufacturer. Please check the spelling.",
            ];
        }

        return null;
    }

    /**
     * Get validated years for a specific model ID.
     */
    public function getValidatedYearsForModel(int $modelId): array
    {
        $vehicleModel = VehicleModel::with(['brand.vehicleType', 'years'])->find($modelId);

        if (!$vehicleModel) {
            return [];
        }

        $brand = $vehicleModel->brand?->name ?? '';
        $vehicleType = $vehicleModel->brand?->vehicleType?->name ?? 'Car';
        $modelName = $vehicleModel->name;

        $dbYears = $vehicleModel->years->pluck('year')->map(fn($y) => (int)$y)->toArray();
        sort($dbYears);

        // Cache Key for model production range
        $cacheKey = 'vehicle_validation_model:' . StrSlug($vehicleType) . ':' . StrSlug($brand) . ':' . StrSlug($modelName);

        // Cache::remember never stores null, so a failed lookup would call Gemini again on every request; gate it.
        $modelValidation = Cache::get($cacheKey);
        if ($modelValidation === null && $this->reserveAiValidationBudget()) {
            $aiResult = $this->geminiService->validateVehicleData($vehicleType, $brand, $modelName);
            if ($aiResult && !empty($aiResult['suggested_years'])) {
                $modelValidation = $aiResult;
                Cache::put($cacheKey, $aiResult, now()->addDays(14));
            }
        }

        if ($modelValidation && !empty($modelValidation['suggested_years'])) {
            $suggested = array_map('intval', $modelValidation['suggested_years']);
            sort($suggested);

            // Filter DB years by AI suggested years when available
            $filteredYears = array_values(array_intersect($dbYears, $suggested));

            // If intersection is empty but suggested years exist, return suggested years formatted
            if (empty($filteredYears) && !empty($suggested)) {
                return array_map(fn($y) => ['id' => null, 'year' => $y, 'validated' => true], $suggested);
            }

            return $vehicleModel->years()
                ->whereIn('year', $filteredYears)
                ->orderByDesc('year')
                ->get()
                ->toArray();
        }

        // Fallback to existing structured DB years if validation is unavailable
        return $vehicleModel->years()
            ->orderByDesc('year')
            ->get()
            ->toArray();
    }

    /**
     * Perform multi-tiered vehicle validation logic.
     */
    protected function performValidation(
        string $vehicleType,
        string $brand,
        string $model,
        ?int $year = null,
        ?string $modelNumber = null
    ): array {
        // Tier 1: Check Local Database Taxonomy
        $dbBrand = VehicleBrand::whereHas('vehicleType', function ($q) use ($vehicleType) {
            $q->where('name', 'LIKE', $vehicleType);
        })->where('name', 'LIKE', $brand)->first();

        $dbModel = null;
        if ($dbBrand) {
            $dbModel = VehicleModel::where('vehicle_brand_id', $dbBrand->id)
                ->where('name', 'LIKE', $model)
                ->first();
        }

        // Tier 2: Call AI Validator (Node.js AI microservice primary, direct Gemini fallback)
        $aiResult = null;
        $aiAllowed = $this->reserveAiValidationBudget();
        if ($aiAllowed && $this->aiServiceClient) {
            try {
                $aiResult = $this->aiServiceClient->validateVehicle($vehicleType, $brand, $model, $year, $modelNumber);
            } catch (\Throwable $e) {
                Log::warning('[VehicleValidationService] AI microservice validation failed: ' . $e->getMessage());
            }
        }

        if ($aiAllowed && (!$aiResult || ($aiResult['status'] ?? '') === 'validation_unavailable')) {
            try {
                $geminiResult = $this->geminiService->validateVehicleData($vehicleType, $brand, $model, $year, $modelNumber);
                if (is_array($geminiResult)) {
                    $aiResult = $geminiResult;
                }
            } catch (\Throwable $e) {
                Log::warning('[VehicleValidationService] Gemini validation failed: ' . $e->getMessage());
            }
        }

        if (is_array($aiResult) && ($aiResult['status'] ?? '') !== 'validation_unavailable') {
            $status = strtolower(trim((string)($aiResult['status'] ?? 'uncertain')));
            if (!in_array($status, ['verified', 'likely_valid', 'invalid', 'uncertain'], true)) {
                $status = ($aiResult['is_valid'] ?? null) === false ? 'invalid' : 'uncertain';
            }

            $brandExists = array_key_exists('brand_exists', $aiResult)
                ? (bool) $aiResult['brand_exists']
                : ($status !== 'invalid');
            $modelExists = array_key_exists('model_exists', $aiResult)
                ? (bool) $aiResult['model_exists']
                : ($status !== 'invalid');
            $vehicleExists = array_key_exists('vehicle_exists', $aiResult)
                ? (bool) $aiResult['vehicle_exists']
                : ($brandExists && $modelExists && $status !== 'invalid');
            $typeMatches = array_key_exists('type_matches', $aiResult)
                ? (bool) $aiResult['type_matches']
                : true;
            $issueType = strtolower(trim((string)($aiResult['issue_type'] ?? 'none')));

            $suggestedYears = array_values(array_filter(
                array_map('intval', (array)($aiResult['suggested_years'] ?? [])),
                static fn ($y) => $y >= 1900 && $y <= ((int) date('Y') + 2)
            ));

            $prodStart = isset($aiResult['production_year_start']) && is_numeric($aiResult['production_year_start'])
                ? (int) $aiResult['production_year_start']
                : (empty($suggestedYears) ? null : min($suggestedYears));
            $prodEnd = isset($aiResult['production_year_end']) && is_numeric($aiResult['production_year_end'])
                ? (int) $aiResult['production_year_end']
                : (empty($suggestedYears) ? null : max($suggestedYears));

            $yearValid = array_key_exists('year_valid', $aiResult) ? (bool) $aiResult['year_valid'] : true;

            // Never blame the year when the vehicle itself does not exist
            if (!$vehicleExists || !$brandExists || !$modelExists) {
                $status = 'invalid';
                $suggestedYears = [];
                $prodStart = null;
                $prodEnd = null;
                $yearValid = true;
                if ($issueType === 'none' || $issueType === 'invalid_year') {
                    $issueType = !$brandExists ? 'nonexistent_brand' : 'nonexistent_model';
                }
            } elseif (!$typeMatches) {
                $status = 'invalid';
                $issueType = 'type_mismatch';
            } elseif ($year !== null) {
                if (!empty($suggestedYears) && !in_array($year, $suggestedYears, true)) {
                    if ($prodStart && $prodEnd && ($year < $prodStart || $year > $prodEnd)) {
                        $yearValid = false;
                    } elseif (!$prodStart || !$prodEnd) {
                        $yearValid = false;
                    }
                } elseif ($prodStart && $prodEnd && ($year < $prodStart || $year > $prodEnd + 1)) {
                    $yearValid = false;
                }

                if (!$yearValid) {
                    $status = 'invalid';
                    $issueType = 'invalid_year';
                }
            }

            $isValid = ($aiResult['is_valid'] ?? ($status === 'verified' || $status === 'likely_valid'))
                && $vehicleExists
                && $brandExists
                && $modelExists
                && $typeMatches
                && $yearValid
                && $status !== 'invalid';

            if (!$isValid && $status !== 'uncertain') {
                $status = 'invalid';
            }

            $reason = trim((string)($aiResult['reason'] ?? ''));
            if ($reason === '') {
                if (!$brandExists) {
                    $reason = "\"{$brand}\" is not a recognized {$vehicleType} manufacturer.";
                } elseif (!$modelExists || !$vehicleExists) {
                    $reason = "\"{$brand} {$model}\" was not found as a real production vehicle model.";
                } elseif (!$typeMatches) {
                    $reason = "\"{$brand} {$model}\" does not match the selected vehicle type ({$vehicleType}).";
                } elseif (!$yearValid) {
                    $reason = "The model year {$year} does not match the known production years for {$brand} {$model}.";
                } else {
                    $reason = 'Vehicle validation completed.';
                }
            }

            $suggestedCorrection = isset($aiResult['suggested_correction']) && is_string($aiResult['suggested_correction']) && trim($aiResult['suggested_correction']) !== ''
                ? trim($aiResult['suggested_correction'])
                : null;

            return [
                'is_valid' => $isValid,
                'vehicle_exists' => $vehicleExists,
                'brand_exists' => $brandExists,
                'model_exists' => $modelExists,
                'type_matches' => $typeMatches,
                'issue_type' => $isValid ? 'none' : $issueType,
                'status' => $status,
                'confidence' => (float)($aiResult['confidence'] ?? 0.85),
                'vehicle_type' => $vehicleType,
                'brand' => $brand,
                'model' => $model,
                'requested_year' => $year,
                'year_valid' => $yearValid,
                'production_year_start' => $prodStart,
                'production_year_end' => $prodEnd,
                'suggested_years' => $suggestedYears,
                'suggested_correction' => $suggestedCorrection,
                'reason' => $reason,
            ];
        }

        // Tier 3: Structured DB Fallback if AI is offline
        if ($dbModel) {
            $dbYears = $dbModel->years->pluck('year')->map(fn($y) => (int)$y)->toArray();
            $yearValid = $year ? in_array($year, $dbYears, true) : true;

            return [
                'is_valid' => $yearValid,
                'vehicle_exists' => true,
                'brand_exists' => true,
                'model_exists' => true,
                'type_matches' => true,
                'issue_type' => $yearValid ? 'none' : 'invalid_year',
                'status' => $yearValid ? 'likely_valid' : 'invalid',
                'confidence' => 0.80,
                'vehicle_type' => $vehicleType,
                'brand' => $brand,
                'model' => $model,
                'requested_year' => $year,
                'year_valid' => $yearValid,
                'production_year_start' => empty($dbYears) ? null : min($dbYears),
                'production_year_end' => empty($dbYears) ? null : max($dbYears),
                'suggested_years' => $dbYears,
                'suggested_correction' => null,
                'reason' => $yearValid
                    ? 'Vehicle matched existing database taxonomy.'
                    : 'The requested model year is not listed in our database for this model.',
            ];
        }

        // Default Fallback when validation is unavailable
        return [
            'is_valid' => true,
            'vehicle_exists' => true,
            'brand_exists' => true,
            'model_exists' => true,
            'type_matches' => true,
            'issue_type' => 'none',
            'status' => 'validation_unavailable',
            'confidence' => 0.50,
            'vehicle_type' => $vehicleType,
            'brand' => $brand,
            'model' => $model,
            'requested_year' => $year,
            'year_valid' => true,
            'production_year_start' => null,
            'production_year_end' => null,
            'suggested_years' => [],
            'suggested_correction' => null,
            'reason' => 'Vehicle verification is temporarily unavailable.',
        ];
    }

    /**
     * Quality metrics for Admin Dashboard inspection.
     */
    public function getVehicleDataQualityMetrics(): array
    {
        $totalModels = VehicleModel::count();
        $modelsWithYears = VehicleModel::with(['brand.vehicleType', 'years'])->has('years')->get();

        $conflicts = [];
        $validatedCount = 0;

        foreach ($modelsWithYears->take(50) as $vModel) {
            $dbYears = $vModel->years->pluck('year')->map(fn($y) => (int)$y)->toArray();
            if (empty($dbYears)) continue;

            sort($dbYears);
            $dbMin = min($dbYears);
            $dbMax = max($dbYears);

            $brandName = $vModel->brand?->name ?? 'Unknown';
            $typeName = $vModel->brand?->vehicleType?->name ?? 'Car';

            $cacheKey = 'vehicle_validation_model:' . StrSlug($typeName) . ':' . StrSlug($brandName) . ':' . StrSlug($vModel->name);
            $validation = Cache::get($cacheKey);

            if ($validation && !empty($validation['suggested_years'])) {
                $validatedCount++;
                $aiYears = array_map('intval', $validation['suggested_years']);
                $aiMin = min($aiYears);
                $aiMax = max($aiYears);

                if ($dbMin < $aiMin || $dbMax > $aiMax) {
                    $conflicts[] = [
                        'model_id' => $vModel->id,
                        'brand' => $brandName,
                        'model' => $vModel->name,
                        'db_year_range' => "{$dbMin}–{$dbMax}",
                        'validated_year_range' => "{$aiMin}–{$aiMax}",
                        'status' => 'data_conflict',
                    ];
                }
            }
        }

        return [
            'total_models' => $totalModels,
            'validated_models_cached' => $validatedCount,
            'data_conflicts_count' => count($conflicts),
            'conflicts' => $conflicts,
        ];
    }
}

function StrSlug(string $title): string
{
    return strtolower(trim(preg_replace('/[^A-Za-z0-9]+/', '_', $title), '_'));
}
