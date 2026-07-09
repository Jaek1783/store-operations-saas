<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('incidents')) {
            return;
        }

        Schema::table('incidents', function (Blueprint $table) {
            if (! Schema::hasColumn('incidents', 'occurred_at')) {
                $table->timestamp('occurred_at')->nullable()->after('status');
            }
            if (! Schema::hasColumn('incidents', 'occurrence_number')) {
                $table->unsignedSmallInteger('occurrence_number')->default(1)->after('occurred_at');
            }
            if (! Schema::hasColumn('incidents', 'log_section')) {
                $table->string('log_section', 50)->nullable()->after('source_key');
            }
            if (! Schema::hasColumn('incidents', 'log_fingerprint')) {
                $table->string('log_fingerprint', 64)->nullable()->after('log_section');
                $table->index(['site_id', 'log_section', 'log_fingerprint']);
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('incidents')) {
            return;
        }

        Schema::table('incidents', function (Blueprint $table) {
            if (Schema::hasColumn('incidents', 'log_fingerprint')) {
                $table->dropIndex(['site_id', 'log_section', 'log_fingerprint']);
                $table->dropColumn('log_fingerprint');
            }
            if (Schema::hasColumn('incidents', 'log_section')) {
                $table->dropColumn('log_section');
            }
            if (Schema::hasColumn('incidents', 'occurrence_number')) {
                $table->dropColumn('occurrence_number');
            }
            if (Schema::hasColumn('incidents', 'occurred_at')) {
                $table->dropColumn('occurred_at');
            }
        });
    }
};
