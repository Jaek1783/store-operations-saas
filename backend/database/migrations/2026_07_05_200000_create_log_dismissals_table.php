<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('log_dismissals')) {
            return;
        }

        Schema::create('log_dismissals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('site_id')->constrained()->cascadeOnDelete();
            $table->string('section', 50);
            $table->string('fingerprint', 64);
            $table->timestamps();

            $table->unique(['site_id', 'section', 'fingerprint']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('log_dismissals');
    }
};
