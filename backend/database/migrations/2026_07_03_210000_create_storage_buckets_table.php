<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('storage_buckets')) {
            Schema::create('storage_buckets', function (Blueprint $table) {
                $table->id();
                $table->foreignId('site_id')->nullable()->constrained()->nullOnDelete();
                $table->string('name');
                $table->string('provider')->default('r2');
                $table->string('bucket_name');
                $table->string('account_id')->nullable();
                $table->string('endpoint')->nullable();
                $table->string('public_url')->nullable();
                $table->text('access_key_id')->nullable();
                $table->text('secret_access_key')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('storage_buckets');
    }
};
