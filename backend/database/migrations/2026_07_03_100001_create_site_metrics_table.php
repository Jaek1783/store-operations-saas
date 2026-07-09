<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_metrics', function (Blueprint $table) {
            $table->id();
            $table->foreignId('site_id')->constrained()->cascadeOnDelete();
            $table->json('seo')->nullable();
            $table->json('errors')->nullable();
            $table->json('traffic')->nullable();
            $table->unsignedSmallInteger('overall_score')->nullable();
            $table->string('overall_status')->default('unknown');
            $table->timestamp('checked_at');
            $table->timestamps();

            $table->index(['site_id', 'checked_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_metrics');
    }
};
