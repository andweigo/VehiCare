<?php

namespace App\Services;

use App\Models\RepairShop;
use Illuminate\Support\Facades\Log;

class RepairShopService
{
    /**
     * Find nearby active repair shops from the administrator-managed directory.
     * Computes Haversine geographic distance in meters and kilometers.
     *
     * @param float $latitude User latitude
     * @param float $longitude User longitude
     * @param float|int $radius Radius in km or meters (if > 100, treated as meters)
     * @param string|null $vehicleType
     * @return array
     */
    public function findNearby(float $latitude, float $longitude, float|int $radius = 10, ?string $vehicleType = null): array
    {
        // Normalize radius: if passed in meters (e.g. 5000), convert to kilometers
        $radiusKm = $radius > 100 ? ($radius / 1000) : (float) $radius;
        if ($radiusKm <= 0) {
            $radiusKm = 10.0;
        }

        $category = $this->normalizeCategory($vehicleType);

        Log::info('[RepairShopService] Processing nearby shop request', [
            'radius_km' => $radiusKm,
            'vehicle_type' => $vehicleType,
            'category' => $category,
        ]);

        // Query only active administrator-managed repair shops
        $shops = RepairShop::query()
            ->where('is_active', true)
            ->whereNotNull('latitude')
            ->whereNotNull('longitude')
            ->get()
            ->filter(function ($shop) use ($category) {
                if (empty($category) || $category === 'all') {
                    return true;
                }
                $shopCategories = array_filter(
                    [$shop->vehicle_category, $shop->type],
                    fn ($shopCategory) => trim((string) $shopCategory) !== ''
                );

                if (empty($shopCategories)) {
                    return true;
                }

                foreach ($shopCategories as $shopCategory) {
                    $normalizedShopCategory = $this->normalizeCategory((string) $shopCategory);
                    if ($normalizedShopCategory === 'all' || $normalizedShopCategory === $category) {
                        return true;
                    }
                }

                return false;
            })
            ->map(function ($shop) use ($latitude, $longitude) {
                $shopLat = (float) $shop->latitude;
                $shopLng = (float) $shop->longitude;

                $distanceMeters = $this->calculateHaversineDistance($latitude, $longitude, $shopLat, $shopLng);
                $distanceKm = round($distanceMeters / 1000, 2);
                $distanceFormatted = $distanceKm < 1 ? round($distanceMeters) . ' m' : $distanceKm . ' km';

                return [
                    'id' => $shop->id,
                    'name' => $shop->name,
                    'type' => $shop->type ?? $shop->vehicle_category ?? 'car',
                    'vehicle_category' => $shop->vehicle_category ?? $shop->type ?? 'car',
                    'address' => $shop->address,
                    'latitude' => $shopLat,
                    'longitude' => $shopLng,
                    'contact_number' => $shop->contact_number ?? $shop->phone_number,
                    'phone_number' => $shop->phone_number ?? $shop->contact_number,
                    'phone' => $shop->phone_number ?? $shop->contact_number,
                    'operating_hours' => $shop->operating_hours,
                    'opening_hours' => $shop->operating_hours,
                    'source' => $shop->source ?? 'admin',
                    'is_active' => (bool) $shop->is_active,
                    // The stored ratings and badges are defaults nobody checked, so they are not shown as facts.
                    'rating' => null,
                    'verified' => false,
                    'is_certified' => false,
                    'distance' => $distanceKm,
                    'distance_km' => $distanceKm,
                    'distance_meters' => round($distanceMeters),
                    'distance_formatted' => $distanceFormatted,
                    'relevance' => 'high',
                ];
            })
            ->filter(function ($shop) use ($radiusKm) {
                return $shop['distance_km'] <= $radiusKm;
            })
            ->values()
            ->toArray();

        $shops = $this->deduplicateShops($shops);

        // Sort by distance ascending (nearest to farthest)
        usort($shops, function ($a, $b) {
            return $a['distance_meters'] <=> $b['distance_meters'];
        });

        Log::info('[RepairShopService] Nearby search results ready', ['count' => count($shops)]);

        return $shops;
    }

    /**
     * Deduplicate repair shops that share the exact same normalized address,
     * rounded coordinates (~11m), and normalized vehicle category.
     * Prefers the record with more complete metadata (operating hours, phone, newer ID).
     *
     * @param array<int, array<string, mixed>> $shops
     * @return array<int, array<string, mixed>>
     */
    protected function deduplicateShops(array $shops): array
    {
        $byKey = [];

        foreach ($shops as $shop) {
            $normalizedAddress = strtolower(trim((string) preg_replace('/\s+/', ' ', (string) ($shop['address'] ?? ''))));
            $latKey = number_format((float) ($shop['latitude'] ?? 0), 4, '.', '');
            $lngKey = number_format((float) ($shop['longitude'] ?? 0), 4, '.', '');
            $catKey = $this->normalizeCategory((string) ($shop['vehicle_category'] ?? $shop['type'] ?? 'all'));

            $dedupeKey = $normalizedAddress !== ''
                ? "{$normalizedAddress}|{$latKey}|{$lngKey}|{$catKey}"
                : 'id:' . ($shop['id'] ?? spl_object_id((object) $shop));

            if (!isset($byKey[$dedupeKey])) {
                $byKey[$dedupeKey] = $shop;
                continue;
            }

            $existing = $byKey[$dedupeKey];
            $existingScore =
                (!empty($existing['operating_hours']) ? 4 : 0) +
                (!empty($existing['phone']) ? 2 : 0) +
                (!empty($existing['verified']) ? 1 : 0);
            $candidateScore =
                (!empty($shop['operating_hours']) ? 4 : 0) +
                (!empty($shop['phone']) ? 2 : 0) +
                (!empty($shop['verified']) ? 1 : 0);

            if ($candidateScore > $existingScore || ($candidateScore === $existingScore && ((int) ($shop['id'] ?? 0) > (int) ($existing['id'] ?? 0)))) {
                $byKey[$dedupeKey] = $shop;
            }
        }

        return array_values($byKey);
    }

    /**
     * Normalize vehicle category string.
     */
    protected function normalizeCategory(?string $vehicleType): string
    {
        $type = strtolower(trim((string) $vehicleType));

        if ($type === '') {
            return 'all';
        }

        if (in_array($type, ['all', 'any', 'general', 'all vehicle types', 'all_vehicles', 'all_vehicle_types'], true)) {
            return 'all';
        }

        if (str_contains($type, 'moto') || str_contains($type, 'scooter')) {
            return 'motorcycle';
        }

        if (str_contains($type, 'bike') || str_contains($type, 'bicycle')) {
            return 'bicycle';
        }

        return 'car';
    }

    /**
     * Compute Haversine distance between two lat/lng points in meters.
     */
    public function calculateHaversineDistance(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $earthRadius = 6371000; // Earth radius in meters

        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);

        $a = sin($dLat / 2) * sin($dLat / 2) +
            cos(deg2rad($lat1)) * cos(deg2rad($lat2)) *
            sin($dLon / 2) * sin($dLon / 2);

        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));

        return $earthRadius * $c;
    }
}
