<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Site;
use App\Services\Monitoring\LogDismissalService;
use App\Services\Monitoring\SiteLogCollector;
use App\Services\Monitoring\SiteMonitor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class SiteController extends Controller
{
    public function index(): JsonResponse
    {
        $sites = Site::with('latestMetric')->orderBy('name')->get();

        return response()->json(['data' => $sites]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'url' => 'required|url|max:500',
            'stack' => 'nullable|string|in:laravel,wordpress,nextjs,other',
        ]);

        $validated['stack'] ??= 'other';

        $site = Site::create($validated);
        $this->provisionAgent($site);
        $site->refresh();

        return response()->json([
            'data' => $site->load('latestMetric'),
            'agent_credentials' => $this->agentCredentialsPayload($site),
        ], 201);
    }

    public function show(Site $site): JsonResponse
    {
        $site->load(['latestMetric', 'metrics' => fn ($q) => $q->latest('checked_at')->limit(30)]);

        return response()->json(['data' => $site]);
    }

    public function update(Request $request, Site $site): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'url' => 'sometimes|url|max:500',
            'stack' => 'nullable|string|in:laravel,wordpress,nextjs,other',
            'is_active' => 'sometimes|boolean',
        ]);

        $site->update($validated);

        if (array_key_exists('url', $validated) || array_key_exists('stack', $validated)) {
            $site->refresh();
            if (! filled($site->agent_url)) {
                $defaultUrl = $this->defaultAgentUrl($site);
                if ($defaultUrl !== null) {
                    $site->update(['agent_url' => $defaultUrl]);
                }
            }
        }

        return response()->json(['data' => $site->fresh('latestMetric')]);
    }

    public function agentCredentials(Site $site): JsonResponse
    {
        if (! filled($site->api_token)) {
            $this->provisionAgent($site);
            $site->refresh();
        }

        return response()->json(['data' => $this->agentCredentialsPayload($site)]);
    }

    public function updateAgentCredentials(Request $request, Site $site): JsonResponse
    {
        if ($this->agentConnected($site)) {
            return response()->json(['message' => '연결된 에이전트 URL은 변경할 수 없습니다.'], 422);
        }

        $validated = $request->validate([
            'agent_url' => 'required|url|max:500',
        ]);

        $site->update(['agent_url' => rtrim($validated['agent_url'], '/')]);
        $site->refresh();

        return response()->json(['data' => $this->agentCredentialsPayload($site)]);
    }

    public function siteConfigCredentials(Site $site): JsonResponse
    {
        if ($site->stack !== 'laravel') {
            return response()->json(['message' => 'PortOne 설정 API 토큰은 Laravel 사이트에서만 사용합니다.'], 422);
        }

        if (! filled($site->site_config_token)) {
            $site->update(['site_config_token' => bin2hex(random_bytes(32))]);
            $site->refresh();
        }

        return response()->json([
            'data' => [
                'site_config_token' => (string) $site->site_config_token,
                'usage' => 'Laravel .env WORMSBRO_API_TOKEN — /api/site-config/portone 전용 (모니터링 에이전트 KEY와 별도)',
            ],
        ]);
    }

    private function provisionAgent(Site $site): void
    {
        $updates = [];

        if (! filled($site->api_token)) {
            $updates['api_token'] = bin2hex(random_bytes(32));
        }

        if ($site->stack === 'laravel' && ! filled($site->site_config_token)) {
            $updates['site_config_token'] = bin2hex(random_bytes(32));
        }

        if (! filled($site->agent_url)) {
            $defaultUrl = $this->defaultAgentUrl($site);
            if ($defaultUrl !== null) {
                $updates['agent_url'] = $defaultUrl;
            }
        }

        if ($updates !== []) {
            $site->update($updates);
        }
    }

    /** @return array{api_token: string, agent_url: string|null, suggested_agent_url: string|null, stack: string|null, agent_connected: bool, plugin_hint: string|null} */
    private function agentCredentialsPayload(Site $site): array
    {
        $connected = $this->agentConnected($site);

        return [
            'api_token' => (string) $site->api_token,
            'agent_url' => $site->agent_url,
            'suggested_agent_url' => $this->defaultAgentUrl($site),
            'stack' => $site->stack,
            'agent_connected' => $connected,
            'plugin_hint' => $site->stack === 'wordpress'
                ? 'WordPress WormsBro Agent 플러그인 설정에 아래 모니터링 API KEY만 붙여넣으세요. (PortOne과 무관)'
                : ($site->stack === 'laravel'
                    ? 'wormsbro-agent.php 또는 .env WORMSBRO_AGENT_TOKEN에 아래 모니터링 API KEY를 설정하세요. PortOne 설정은 별도 토큰입니다.'
                    : null),
        ];
    }

    private function agentConnected(Site $site): bool
    {
        if (! filled($site->agent_url) || ! filled($site->api_token)) {
            return false;
        }

        try {
            $response = Http::withToken($site->api_token)
                ->timeout(5)
                ->acceptJson()
                ->get(rtrim($site->agent_url, '/').'/health');

            return $response->successful();
        } catch (\Throwable) {
            return false;
        }
    }

    private function defaultAgentUrl(Site $site): ?string
    {
        $base = rtrim($site->url, '/');

        return match ($site->stack) {
            'wordpress' => $base.'/wormsbro-agent.php',
            'laravel' => $base.'/wormsbro-agent',
            default => null,
        };
    }

    public function testAgent(Site $site): JsonResponse
    {
        if (! filled($site->agent_url) || ! filled($site->api_token)) {
            return response()->json(['message' => '에이전트 URL과 API 토큰을 먼저 등록하세요.'], 422);
        }

        try {
            $response = Http::withToken($site->api_token)
                ->timeout(10)
                ->acceptJson()
                ->get(rtrim($site->agent_url, '/').'/health');

            if (! $response->successful()) {
                return response()->json([
                    'message' => '에이전트 연결 실패 (HTTP '.$response->status().')',
                    'status' => 'error',
                ], 422);
            }

            return response()->json([
                'message' => '에이전트 연결 성공',
                'status' => 'ok',
                'data' => $response->json(),
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => '에이전트에 연결할 수 없습니다.',
                'status' => 'error',
            ], 422);
        }
    }

    public function destroy(Site $site): JsonResponse
    {
        $site->delete();

        return response()->json(['message' => 'deleted']);
    }

    public function check(Site $site, SiteMonitor $monitor): JsonResponse
    {
        if (! $site->is_active) {
            return response()->json(['message' => '비활성 사이트입니다.'], 422);
        }

        $metric = $monitor->check($site);

        return response()->json([
            'data' => $site->fresh('latestMetric'),
            'metric' => $metric,
        ]);
    }

    public function logs(Site $site, Request $request, SiteLogCollector $collector): JsonResponse
    {
        $lines = min(200, max(10, (int) $request->query('lines', 50)));

        return response()->json(['data' => $collector->collect($site, $lines)]);
    }

    public function dismissLog(Site $site, Request $request, LogDismissalService $dismissals): JsonResponse
    {
        $validated = $request->validate([
            'section' => 'required|string|in:error_logs,client_errors',
            'fingerprint' => 'required|string|max:64',
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'occurred_at' => 'nullable|date',
            'severity' => 'nullable|string|in:low,medium,high,critical',
        ]);

        $incident = $dismissals->resolve($site, $validated);

        if ($validated['section'] === 'client_errors') {
            $dismissals->syncLatestMetricClientErrors($site->fresh('latestMetric'));
        }

        return response()->json(['ok' => true, 'data' => $incident->load('site')]);
    }
}
