<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Clean up orphaned legacy seeded repair shops that were duplicated when
     * RepairShopSeeder renamed them while keying updateOrCreate() by name.
     */
    public function up(): void
    {
        if (!Schema::hasTable('repair_shops')) {
            return;
        }

        $legacyRenames = [
            'SpeedyAuto Certified Service Center' => 'SpeedyAuto Service Center',
            'Mindoro AutoCare & Mechanical Specialist' => 'Mindoro AutoCare Specialist',
            'Calapan SpeedAuto Certified Service Center' => 'Calapan SpeedAuto Service Center',
        ];

        $hasReferralsTable = Schema::hasTable('service_referrals')
            && Schema::hasColumn('service_referrals', 'repair_shop_id');

        foreach ($legacyRenames as $legacyName => $canonicalName) {
            $legacy = DB::table('repair_shops')->where('name', $legacyName)->first();
            if (!$legacy) {
                continue;
            }

            $canonical = DB::table('repair_shops')->where('name', $canonicalName)->first();
            if ($canonical) {
                if ($hasReferralsTable) {
                    DB::table('service_referrals')
                        ->where('repair_shop_id', $legacy->id)
                        ->update(['repair_shop_id' => $canonical->id]);
                }

                DB::table('repair_shops')->where('id', $legacy->id)->delete();
            } else {
                DB::table('repair_shops')
                    ->where('id', $legacy->id)
                    ->update(['name' => $canonicalName]);
            }
        }

        // Ensure the test-only inactive garage remains deactivated
        if (Schema::hasColumn('repair_shops', 'is_active')) {
            DB::table('repair_shops')
                ->where('name', 'Legacy Garage (Inactive)')
                ->update(['is_active' => false]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Data cleanup migration; intentionally non-destructive on rollback.
    }
};
