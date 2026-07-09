<?php

namespace App\Services\Monitoring;

use App\Models\Incident;
use App\Models\Site;
use App\Models\SiteMetric;

class IncidentAutoRegistrar
{
    public function sync(Site $site, SiteMetric $metric, string $siteStatus): void
    {
        $issues = $this->collectIssues($site, $metric, $siteStatus);
        $activeKeys = [];

        foreach ($issues as $issue) {
            $activeKeys[] = $issue['key'];
            $this->openOrUpdate($site, $issue);
        }

        $this->resolveStale($site, $activeKeys);
    }

    /** @return list<array{key: string, title: string, description: string, severity: string}> */
    private function collectIssues(Site $site, SiteMetric $metric, string $siteStatus): array
    {
        $issues = [];

        if (in_array($siteStatus, ['offline', 'degraded'], true)) {
            $issues[] = [
                'key' => 'status:'.$siteStatus,
                'title' => '사이트 상태 이상: '.$siteStatus,
                'description' => "{$site->name} 상태가 {$siteStatus}입니다. 종합 점수 {$metric->overall_score}점.",
                'severity' => $siteStatus === 'offline' ? 'critical' : 'medium',
            ];
        }

        foreach ($metric->seo['issues'] ?? [] as $seoIssue) {
            $issues[] = [
                'key' => 'seo:'.md5($seoIssue),
                'title' => 'SEO: '.$seoIssue,
                'description' => $seoIssue,
                'severity' => str_contains($seoIssue, 'robots.txt') ? 'medium' : 'low',
            ];
        }

        foreach ($metric->errors['issues'] ?? [] as $errorIssue) {
            if (str_contains($errorIssue, 'SSL 갱신 권장') || str_contains($errorIssue, '프론트엔드 콘솔 에러')) {
                continue;
            }

            $severity = 'medium';
            if (str_contains($errorIssue, '접속 불가') || str_contains($errorIssue, '서버 오류')) {
                $severity = 'critical';
            } elseif (str_contains($errorIssue, '에이전트')) {
                $severity = 'high';
            } elseif (str_contains($errorIssue, 'SSL')) {
                $severity = 'low';
            } elseif (str_contains($errorIssue, '프론트엔드')) {
                $severity = 'medium';
            }

            $issues[] = [
                'key' => 'error:'.md5($errorIssue),
                'title' => $errorIssue,
                'description' => $this->errorDescription($metric, $errorIssue),
                'severity' => $severity,
            ];
        }

        foreach ($metric->errors['data']['client_errors']['recent_errors'] ?? [] as $clientError) {
            if (! is_array($clientError)) {
                continue;
            }

            $message = (string) ($clientError['message'] ?? 'Unknown error');
            $issues[] = [
                'key' => 'client:'.md5($message.'|'.($clientError['source'] ?? '').'|'.($clientError['line'] ?? '')),
                'title' => '프론트엔드: '.$message,
                'description' => $this->clientErrorDescription($clientError),
                'severity' => 'medium',
            ];
        }

        return $issues;
    }

    private function errorDescription(SiteMetric $metric, string $issue): string
    {
        if (! str_contains($issue, '에이전트')) {
            return $issue;
        }

        $agent = $metric->errors['data']['agent'] ?? [];
        $recent = $agent['recent_errors'] ?? [];

        if ($recent === []) {
            return $issue;
        }

        return $issue."\n\n최근 로그:\n".implode("\n", array_slice($recent, -5));
    }

    /** @param array<string, mixed> $error */
    private function clientErrorDescription(array $error): string
    {
        $parts = array_filter([
            $error['message'] ?? null,
            isset($error['url']) ? 'URL: '.$error['url'] : null,
            isset($error['source']) ? 'Source: '.$error['source'].(! empty($error['line']) ? ':'.$error['line'] : '') : null,
            isset($error['stack']) ? "Stack:\n".$error['stack'] : null,
            isset($error['reported_at']) ? 'Reported: '.$error['reported_at'] : null,
        ]);

        return implode("\n", $parts);
    }

    /** @param array{key: string, title: string, description: string, severity: string} $issue */
    private function openOrUpdate(Site $site, array $issue): void
    {
        $incident = Incident::query()
            ->where('site_id', $site->id)
            ->where('source_key', $issue['key'])
            ->where('status', '!=', 'resolved')
            ->first();

        if ($incident) {
            $incident->update([
                'title' => '[자동] '.$issue['title'],
                'description' => $issue['description'],
                'severity' => $issue['severity'],
            ]);

            return;
        }

        Incident::create([
            'site_id' => $site->id,
            'source_key' => $issue['key'],
            'title' => '[자동] '.$issue['title'],
            'description' => $issue['description'],
            'severity' => $issue['severity'],
            'status' => 'open',
        ]);
    }

    /** @param list<string> $activeKeys */
    private function resolveStale(Site $site, array $activeKeys): void
    {
        Incident::query()
            ->where('site_id', $site->id)
            ->whereNotNull('source_key')
            ->where('status', '!=', 'resolved')
            ->whereNotIn('source_key', $activeKeys)
            ->update([
                'status' => 'resolved',
                'resolved_at' => now(),
            ]);
    }
}
