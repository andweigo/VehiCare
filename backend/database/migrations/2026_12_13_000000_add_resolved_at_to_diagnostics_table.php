<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('diagnostics', 'resolved_at')) {
            Schema::table('diagnostics', function (Blueprint $table) {
                // Set when the user says the problem went away without a logged repair.
                $table->timestamp('resolved_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('diagnostics', 'resolved_at')) {
            Schema::table('diagnostics', function (Blueprint $table) {
                $table->dropColumn('resolved_at');
            });
        }
    }
};
