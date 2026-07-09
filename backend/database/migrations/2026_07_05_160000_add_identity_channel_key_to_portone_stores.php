<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('portone_stores', function (Blueprint $table) {
            $table->text('identity_channel_key')->nullable()->after('channel_key');
        });
    }

    public function down(): void
    {
        Schema::table('portone_stores', function (Blueprint $table) {
            $table->dropColumn('identity_channel_key');
        });
    }
};
