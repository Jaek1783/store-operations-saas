<?php

use App\Models\Site;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sites', function (Blueprint $table) {
            $table->text('site_config_token')->nullable()->after('api_token');
        });

        Site::query()->each(function (Site $site) {
            $updates = [];

            if ($site->stack === 'laravel' && filled($site->api_token) && ! filled($site->site_config_token)) {
                $updates['site_config_token'] = $site->api_token;
            }

            if ($site->stack === 'wordpress') {
                $expected = rtrim($site->url, '/').'/wormsbro-agent.php';
                if ($site->agent_url !== $expected) {
                    $updates['agent_url'] = $expected;
                }
            }

            if ($updates !== []) {
                $site->update($updates);
            }
        });
    }

    public function down(): void
    {
        Schema::table('sites', function (Blueprint $table) {
            $table->dropColumn('site_config_token');
        });
    }
};
