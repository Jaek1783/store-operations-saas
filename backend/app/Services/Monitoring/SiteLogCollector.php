<?php

namespace App\Services\Monitoring;

use App\Models\Site;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class SiteLogCollector
{
    public function __construct(
        private LogDismissalService $dismissals,
    ) {}

    public function collect(Site $site, int $lines = 50): array
    {
        $site->loadMissing('latestMetric');
        $sections = [];
        $agentConnected = filled($site->agent_url) && filled($site->api_token);

        if ($agentConnected) {
            $health = $this->fetchAgentEndpoint($site, 'health');
            $sections[] = $this->healthSection($health);

            $logs = $this->fetchAgentEndpoint($site, 'logs', ['lines' => $lines]);
            $sections[] = $this->errorLogsSection($site, $logs);

            $clientErrors = $this->fetchAgentEndpoint($site, 'client-errors', ['limit' => 50]);
            $sections[] = $this->clientErrorsSection($site, $clientErrors);

            $traffic = $this->fetchAgentEndpoint($site, 'traffic');
            $sections[] = $this->trafficSection($traffic);
        } else {
            $sections[] = [
                'key' => 'agent',
                'title' => '에이전트',
                'status' => 'unavailable',
                'summary' => '에이전트 URL·토큰이 등록되지 않았습니다.',
                'items' => [],
            ];
        }

        $metric = $site->latestMetric;
        if ($metric) {
            $sections[] = $this->monitoringSection('seo', 'SEO 점검', $metric->seo);
            $sections[] = $this->monitoringSection('errors', '오류·SSL 점검', $metric->errors);
            $sections[] = $this->monitoringSection('traffic_metric', '트래픽 점검', $metric->traffic);
        }

        return [
            'site' => [
                'id' => $site->id,
                'name' => $site->name,
                'url' => $site->url,
                'status' => $site->status,
                'stack' => $site->stack,
                'last_checked_at' => $site->last_checked_at,
            ],
            'agent_connected' => $agentConnected,
            'sections' => $sections,
            'fetched_at' => now()->toIso8601String(),
        ];
    }

    private function fetchAgentEndpoint(Site $site, string $endpoint, array $query = []): array
    {
        try {
            $response = Http::timeout(10)
                ->withToken($site->api_token)
                ->acceptJson()
                ->get(rtrim($site->agent_url, '/').'/'.$endpoint, $query);

            if (! $response->successful()) {
                return ['ok' => false, 'status' => $response->status()];
            }

            return ['ok' => true, 'data' => $response->json()];
        } catch (\Throwable $e) {
            return ['ok' => false, 'error' => $e->getMessage()];
        }
    }

    private function healthSection(array $result): array
    {
        if (! ($result['ok'] ?? false)) {
            return [
                'key' => 'health',
                'title' => '에이전트 상태',
                'status' => 'error',
                'summary' => '에이전트 health 조회 실패'.(isset($result['error']) ? ': '.$result['error'] : ''),
                'items' => [],
            ];
        }

        $data = $result['data'] ?? [];

        return [
            'key' => 'health',
            'title' => '에이전트 상태',
            'status' => ($data['status'] ?? '') === 'ok' ? 'ok' : 'warning',
            'summary' => ($data['status'] ?? '') === 'ok' ? '이상 없음' : '주의 필요',
            'items' => [
                ['label' => '상태', 'value' => $data['status'] ?? '—'],
                ['label' => 'PHP', 'value' => $data['php'] ?? '—'],
                ['label' => '디스크 여유', 'value' => isset($data['disk_free_mb']) ? $data['disk_free_mb'].' MB' : '—'],
                ['label' => '로드', 'value' => isset($data['load']) ? implode(', ', $data['load']) : '—'],
                ['label' => '시각', 'value' => $data['time'] ?? '—'],
            ],
        ];
    }

    private function errorLogsSection(Site $site, array $result): array
    {
        if (! ($result['ok'] ?? false)) {
            return [
                'key' => 'error_logs',
                'title' => '서버 에러 로그',
                'status' => 'error',
                'summary' => '로그 조회 실패',
                'items' => [],
            ];
        }

        $data = $result['data'] ?? [];
        $errors = $data['recent_errors'] ?? [];
        $dismissed = $this->dismissals->fingerprints($site, 'error_logs');
        $grouped = $this->groupErrorLogs($errors);

        $items = [];
        foreach ($grouped as $category => $lines) {
            foreach ($lines as $line) {
                $fingerprint = LogDismissalService::fingerprint($line);
                if (in_array($fingerprint, $dismissed, true)) {
                    continue;
                }

                $items[] = [
                    'label' => $category,
                    'value' => $line,
                    'type' => 'server_error',
                    'fingerprint' => $fingerprint,
                    'title' => Str::limit($line, 200, ''),
                    'description' => $line,
                    'occurred_at' => $this->parseLogTimestamp($line),
                ];
            }
        }

        $count = count($items);

        return [
            'key' => 'error_logs',
            'title' => '서버 에러 로그',
            'status' => $count > 0 ? 'error' : 'ok',
            'summary' => $count > 0 ? "조치 필요 로그 {$count}건" : '이상 없음',
            'items' => $items,
        ];
    }

    /** @param list<string> $errors */
    private function groupErrorLogs(array $errors): array
    {
        $groups = [
            'PHP / 애플리케이션' => [],
            '업스트림 / 연결' => [],
            '기타' => [],
        ];

        foreach ($errors as $line) {
            if (preg_match('/PHP (Fatal|Parse|Warning)|Stack trace|Uncaught/i', $line)) {
                $groups['PHP / 애플리케이션'][] = $line;
            } elseif (preg_match('/upstream|connect\(\)|timed out|Connection refused/i', $line)) {
                $groups['업스트림 / 연결'][] = $line;
            } else {
                $groups['기타'][] = $line;
            }
        }

        return array_filter($groups, fn (array $lines) => $lines !== []);
    }

    private function clientErrorsSection(Site $site, array $result): array
    {
        if (! ($result['ok'] ?? false)) {
            return [
                'key' => 'client_errors',
                'title' => '프론트엔드 에러',
                'status' => 'error',
                'summary' => '프론트엔드 에러 조회 실패',
                'items' => [],
            ];
        }

        $data = $result['data'] ?? [];
        $errors = $data['recent_errors'] ?? [];
        $partition = $this->dismissals->partitionClientErrors($site, $errors);

        $items = [];
        foreach ($partition['active'] as $error) {
            $items[] = $this->mapClientErrorItem($error, false);
        }
        foreach ($partition['dismissed'] as $error) {
            $items[] = $this->mapClientErrorItem($error, true);
        }

        $activeCount = count($partition['active']);
        $dismissedCount = count($partition['dismissed']);

        if ($activeCount > 0) {
            $summary = "브라우저 콘솔 에러 {$activeCount}건";
            $status = 'error';
        } elseif ($dismissedCount > 0) {
            $summary = "해결됨 {$dismissedCount}건 (상세 보기)";
            $status = 'ok';
        } else {
            $summary = '이상 없음';
            $status = 'ok';
        }

        return [
            'key' => 'client_errors',
            'title' => '프론트엔드 에러',
            'status' => $status,
            'summary' => $summary,
            'items' => $items,
        ];
    }

    /** @param array<string, mixed> $error */
    private function mapClientErrorItem(array $error, bool $dismissed): array
    {
        $fingerprint = LogDismissalService::clientErrorFingerprint($error);
        $message = (string) ($error['message'] ?? 'Unknown error');
        $meta = [];
        if (! empty($error['url'])) {
            $meta[] = $error['url'];
        }
        if (! empty($error['source'])) {
            $meta[] = $error['source'].(! empty($error['line']) ? ':'.$error['line'] : '');
        }
        if (! empty($error['reported_at'])) {
            $meta[] = $error['reported_at'];
        }

        return [
            'label' => (string) ($error['type'] ?? 'error'),
            'value' => $message.($meta !== [] ? "\n".implode(' · ', $meta) : ''),
            'type' => $dismissed ? 'client_error_dismissed' : 'client_error',
            'stack' => $error['stack'] ?? null,
            'fingerprint' => $fingerprint,
            'title' => $message,
            'description' => trim($message.(! empty($error['stack']) ? "\n".$error['stack'] : '')),
            'occurred_at' => $error['reported_at'] ?? null,
        ];
    }

    private function trafficSection(array $result): array
    {
        if (! ($result['ok'] ?? false)) {
            return [
                'key' => 'traffic',
                'title' => '트래픽 (에이전트)',
                'status' => 'error',
                'summary' => '트래픽 조회 실패',
                'items' => [],
            ];
        }

        $data = $result['data'] ?? [];
        $items = [
            ['label' => '오늘 요청', 'value' => (string) ($data['requests_today'] ?? 0)],
            ['label' => '오늘 방문자', 'value' => (string) ($data['unique_visitors_today'] ?? 0)],
            ['label' => '대역폭', 'value' => isset($data['bandwidth_mb_today']) ? $data['bandwidth_mb_today'].' MB' : '—'],
        ];

        foreach ($data['top_paths'] ?? [] as $path) {
            $items[] = [
                'label' => $path['path'] ?? '—',
                'value' => ($path['hits'] ?? 0).' hits',
                'type' => 'path',
            ];
        }

        return [
            'key' => 'traffic',
            'title' => '트래픽 (에이전트)',
            'status' => 'ok',
            'summary' => '이상 없음',
            'items' => $items,
        ];
    }

    private function parseLogTimestamp(string $line): ?string
    {
        if (! preg_match('/\[(\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2})\]/', $line, $matches)) {
            return null;
        }

        try {
            return Carbon::createFromFormat('Y/m/d H:i:s', $matches[1])->toIso8601String();
        } catch (\Throwable) {
            return null;
        }
    }

    private function monitoringSection(string $key, string $title, ?array $block): array
    {
        if (! $block) {
            return [
                'key' => $key,
                'title' => $title,
                'status' => 'unavailable',
                'summary' => '점검 기록 없음',
                'items' => [],
            ];
        }

        $issues = $block['issues'] ?? [];
        $status = $block['status'] ?? 'unknown';
        $items = [
            ['label' => '점수', 'value' => (string) ($block['score'] ?? '—')],
            ['label' => '상태', 'value' => $status],
        ];

        foreach ($issues as $issue) {
            $items[] = ['label' => '이슈', 'value' => $issue, 'type' => 'issue'];
        }

        return [
            'key' => $key,
            'title' => $title,
            'status' => $status === 'good' ? 'ok' : ($status === 'error' ? 'error' : 'warning'),
            'summary' => $issues === [] ? '이상 없음' : count($issues).'건 이슈',
            'items' => $items,
        ];
    }
}
