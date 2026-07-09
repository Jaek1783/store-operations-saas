<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('portone_stores')) {
            return;
        }

        DB::statement('PRAGMA foreign_keys=OFF');

        DB::statement(<<<'SQL'
CREATE TABLE portone_stores_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    parent_id INTEGER NULL,
    name VARCHAR NOT NULL,
    store_id VARCHAR NULL,
    sub_store_code VARCHAR NULL,
    channel_key TEXT NULL,
    rest_api_key TEXT NULL,
    rest_api_secret TEXT NULL,
    api_base VARCHAR NOT NULL DEFAULT 'https://api.portone.io',
    environment VARCHAR NOT NULL DEFAULT 'live',
    site_id INTEGER NULL,
    is_default TINYINT(1) NOT NULL DEFAULT 0,
    notes TEXT NULL,
    created_at DATETIME NULL,
    updated_at DATETIME NULL,
    FOREIGN KEY(parent_id) REFERENCES portone_stores(id) ON DELETE CASCADE,
    FOREIGN KEY(site_id) REFERENCES sites(id) ON DELETE SET NULL
)
SQL);

        DB::statement(<<<'SQL'
INSERT INTO portone_stores_new (
    id, parent_id, name, store_id, sub_store_code, channel_key, rest_api_key,
    rest_api_secret, api_base, environment, site_id, is_default, notes, created_at, updated_at
)
SELECT
    id, parent_id, name, store_id, sub_store_code, channel_key, rest_api_key,
    rest_api_secret, api_base, environment, site_id, is_default, notes, created_at, updated_at
FROM portone_stores
SQL);

        DB::statement('DROP TABLE portone_stores');
        DB::statement('ALTER TABLE portone_stores_new RENAME TO portone_stores');

        $indexes = collect(DB::select("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='portone_stores'"))
            ->pluck('name');

        if (! $indexes->contains('portone_stores_parent_sub_code_unique')) {
            DB::statement('CREATE UNIQUE INDEX portone_stores_parent_sub_code_unique ON portone_stores (parent_id, sub_store_code)');
        }

        DB::statement('PRAGMA foreign_keys=ON');
    }

    public function down(): void
    {
        // Irreversible without data loss risk for nullable store_id rows.
    }
};
