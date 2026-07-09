<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('portone_stores', function (Blueprint $table) {
            if (! Schema::hasColumn('portone_stores', 'rest_api_key')) {
                $table->text('rest_api_key')->nullable()->after('channel_key');
            }
        });

        if (Schema::hasColumn('portone_stores', 'api_secret') && ! Schema::hasColumn('portone_stores', 'rest_api_secret')) {
            Schema::table('portone_stores', function (Blueprint $table) {
                $table->renameColumn('api_secret', 'rest_api_secret');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('portone_stores', 'rest_api_secret') && ! Schema::hasColumn('portone_stores', 'api_secret')) {
            Schema::table('portone_stores', function (Blueprint $table) {
                $table->renameColumn('rest_api_secret', 'api_secret');
            });
        }

        Schema::table('portone_stores', function (Blueprint $table) {
            if (Schema::hasColumn('portone_stores', 'rest_api_key')) {
                $table->dropColumn('rest_api_key');
            }
        });
    }
};
