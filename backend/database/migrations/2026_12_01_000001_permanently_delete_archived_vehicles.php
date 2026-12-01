<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('vehicles') && Schema::hasColumn('vehicles', 'archived_at')) {
            // Clear active_vehicle_id references pointing to any archived vehicle first
            if (Schema::hasTable('users') && Schema::hasColumn('users', 'active_vehicle_id')) {
                $archivedIds = DB::table('vehicles')->whereNotNull('archived_at')->pluck('id');
                if ($archivedIds->isNotEmpty()) {
                    DB::table('users')
                        ->whereIn('active_vehicle_id', $archivedIds)
                        ->update(['active_vehicle_id' => null]);
                }
            }

            // Permanently remove all archived vehicles across the system
            DB::table('vehicles')->whereNotNull('archived_at')->delete();
        }
    }

    public function down(): void
    {
        // Archived vehicles were permanently purged; no rollback possible.
    }
};
