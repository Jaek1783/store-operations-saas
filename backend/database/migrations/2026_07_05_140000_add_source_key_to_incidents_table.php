<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('incidents') && ! Schema::hasColumn('incidents', 'source_key')) {
            Schema::table('incidents', function (Blueprint $table) {
                $table->string('source_key')->nullable()->after('site_id');
                $table->index(['site_id', 'source_key', 'status']);
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('incidents', 'source_key')) {
            Schema::table('incidents', function (Blueprint $table) {
                $table->dropIndex(['site_id', 'source_key', 'status']);
                $table->dropColumn('source_key');
            });
        }
    }
};
