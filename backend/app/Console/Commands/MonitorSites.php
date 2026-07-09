<?php

namespace App\Console\Commands;

use App\Models\Site;
use App\Services\Monitoring\SiteMonitor;
use Illuminate\Console\Command;

class MonitorSites extends Command
{
    protected $signature = 'sites:monitor {--site= : 특정 사이트 ID만 점검}';

    protected $description = '등록된 사이트의 트래픽·오류·SEO를 점검합니다';

    public function handle(SiteMonitor $monitor): int
    {
        $query = Site::where('is_active', true);

        if ($siteId = $this->option('site')) {
            $query->where('id', $siteId);
        }

        $sites = $query->get();

        if ($sites->isEmpty()) {
            $this->warn('점검할 사이트가 없습니다.');

            return self::SUCCESS;
        }

        foreach ($sites as $site) {
            $this->info("점검 중: {$site->name} ({$site->url})");

            try {
                $metric = $monitor->check($site);
                $this->line("  → 점수 {$metric->overall_score} / 상태 {$metric->overall_status}");
            } catch (\Throwable $e) {
                $this->error("  → 실패: {$e->getMessage()}");
            }
        }

        return self::SUCCESS;
    }
}
