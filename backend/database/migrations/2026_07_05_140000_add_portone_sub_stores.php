<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('portone_stores', function (Blueprint $table) {
            if (! Schema::hasColumn('portone_stores', 'parent_id')) {
                $table->foreignId('parent_id')->nullable()->after('id')
                    ->constrained('portone_stores')->cascadeOnDelete();
            }
            if (! Schema::hasColumn('portone_stores', 'sub_store_code')) {
                $table->string('sub_store_code')->nullable()->after('store_id');
            }
        });

        $indexes = collect(DB::select("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='portone_stores'"))
            ->pluck('name');

        if ($indexes->contains('portone_stores_store_id_unique')) {
            DB::statement('DROP INDEX portone_stores_store_id_unique');
        }

        if (! $indexes->contains('portone_stores_parent_sub_code_unique')) {
            DB::statement('CREATE UNIQUE INDEX portone_stores_parent_sub_code_unique ON portone_stores (parent_id, sub_store_code)');
        }
    }

    public function down(): void
    {
        $indexes = collect(DB::select("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='portone_stores'"))
            ->pluck('name');

        if ($indexes->contains('portone_stores_parent_sub_code_unique')) {
            DB::statement('DROP INDEX portone_stores_parent_sub_code_unique');
        }

        if (! $indexes->contains('portone_stores_store_id_unique')) {
            DB::statement('CREATE UNIQUE INDEX portone_stores_store_id_unique ON portone_stores (store_id)');
        }

        Schema::table('portone_stores', function (Blueprint $table) {
            if (Schema::hasColumn('portone_stores', 'sub_store_code')) {
                $table->dropColumn('sub_store_code');
            }
            if (Schema::hasColumn('portone_stores', 'parent_id')) {
                $table->dropForeign(['parent_id']);
                $table->dropColumn('parent_id');
            }
        });
    }
};
