<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('portone_stores', function (Blueprint $table) {
            if (! Schema::hasColumn('portone_stores', 'payment_channels')) {
                $table->text('payment_channels')->nullable()->after('channel_key');
            }
        });
    }

    public function down(): void
    {
        Schema::table('portone_stores', function (Blueprint $table) {
            if (Schema::hasColumn('portone_stores', 'payment_channels')) {
                $table->dropColumn('payment_channels');
            }
        });
    }
};
