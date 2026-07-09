<?php

namespace App\Services\Monitoring;

use App\Models\Site;
use Illuminate\Support\Facades\Http;

class TrafficCollector
{
    /**
     * 스택 무관 트래픽 수집:
     * 1) 에이전트가 access log 파싱 결과를 제공하면 사용
     * 2) 없으면 응답 시간·가용성 기반 추정치만 기록
     */
    public function collect(Site $site, array $httpProbe): array
    {
        $agentData = $this->fetchFromAgent($site);

        if ($agentData !== null) {
            return $this->buildFromAgent($agentData);
        }

        return $this->buildEstimated($httpProbe);
    }

    private function fetchFromAgent(Site $site): ?array
    {
        if (! $site->agent_url || ! $site->api_token) {
            return null;
        }

        try {
            $response = Http::timeout(10)
                ->withToken($site->api_token)
                ->get(rtrim($site->agent_url, '/').'/traffic');

            if (! $response->successful()) {
                return null;
            }

            return $response->json();
        } catch (\Throwable) {
            return null;
        }
    }

    private function buildFromAgent(array $data): array
    {
        $requestsToday = (int) ($data['requests_today'] ?? 0);
        $uniqueVisitors = (int) ($data['unique_visitors_today'] ?? 0);

        return [
            'source' => 'agent',
            'status' => 'good',
            'score' => 100,
            'issues' => [],
            'data' => [
                'requests_today' => $requestsToday,
                'unique_visitors_today' => $uniqueVisitors,
                'requests_7d' => (int) ($data['requests_7d'] ?? 0),
                'top_paths' => $data['top_paths'] ?? [],
                'bandwidth_mb_today' => $data['bandwidth_mb_today'] ?? null,
            ],
        ];
    }

    private function buildEstimated(array $httpProbe): array
    {
        $issues = ['에이전트 미연결 — 정확한 트래픽 데이터 없음 (추정치만 표시)'];
        $responseMs = $httpProbe['response_ms'] ?? null;
        $ok = ($httpProbe['ok'] ?? false) === true;

        return [
            'source' => 'estimated',
            'status' => $ok ? 'warning' : 'error',
            'score' => $ok ? 50 : 0,
            'issues' => $issues,
            'data' => [
                'availability' => $ok ? 'up' : 'down',
                'response_ms' => $responseMs,
                'note' => '원격 서버에 wormsbro-agent를 설치하면 일일 방문·요청 수를 확인할 수 있습니다.',
            ],
        ];
    }
}
