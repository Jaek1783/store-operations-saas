<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sites', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('url');
            $table->string('stack')->nullable()->comment('laravel, wordpress, nextjs, other');
            $table->string('agent_url')->nullable();
            $table->text('api_token')->nullable();
            $table->boolean('is_active')->default(true);
            $table->string('status')->default('unknown')->comment('online, offline, degraded, unknown');
            $table->timestamp('last_checked_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sites');
    }
};
