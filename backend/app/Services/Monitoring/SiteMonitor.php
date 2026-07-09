<?php

namespace App\Services\Monitoring;

use App\Models\Site;
use App\Models\SiteMetric;

class SiteMonitor
{
    public function __construct(
        private SeoAnalyzer $seoAnalyzer,
        private ErrorProbe $errorProbe,
        private TrafficCollector $trafficCollector,
        private IncidentAutoRegistrar $incidentRegistrar,
    ) {}

    public function check(Site $site): SiteMetric
    {
        $seo = $this->seoAnalyzer->analyze($site->url);
        $errors = $this->errorProbe->probe($site);
        $traffic = $this->trafficCollector->collect($site, $errors['data']['http'] ?? []);

        $scores = [$seo['score'], $errors['score'], $traffic['score']];
        $overallScore = (int) round(array_sum($scores) / count($scores));

        $statuses = [$seo['status'], $errors['status'], $traffic['status']];
        $overallStatus = in_array('error', $statuses, true)
            ? 'error'
            : (in_array('warning', $statuses, true) ? 'warning' : 'good');

        $siteStatus = $errors['status'] === 'error' ? 'offline' : ($overallStatus === 'good' ? 'online' : 'degraded');

        $metric = SiteMetric::create([
            'site_id' => $site->id,
            'seo' => $seo,
            'errors' => $errors,
            'traffic' => $traffic,
            'overall_score' => $overallScore,
            'overall_status' => $overallStatus,
            'checked_at' => now(),
        ]);

        $site->update([
            'status' => $siteStatus,
            'last_checked_at' => now(),
        ]);

        $this->incidentRegistrar->sync($site->fresh(), $metric, $siteStatus);

        return $metric;
    }
}
