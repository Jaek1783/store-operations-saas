<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('portone_stores')) {
            Schema::create('portone_stores', function (Blueprint $table) {
                $table->id();
                $table->string('name');
                $table->string('store_id');
                $table->text('channel_key')->nullable();
                $table->text('api_secret')->nullable();
                $table->string('api_base')->default('https://api.portone.io');
                $table->string('environment')->default('live');
                $table->foreignId('site_id')->nullable()->constrained()->nullOnDelete();
                $table->boolean('is_default')->default(false);
                $table->text('notes')->nullable();
                $table->timestamps();

                $table->unique('store_id');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('portone_stores');
    }
};
