<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Site;
use App\Services\Monitoring\SiteAgentClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SiteAccessController extends Controller
{
    public function show(Site $site, SiteAgentClient $agent): JsonResponse
    {
        $policy = $agent->request($site, 'GET', 'access-policy');
        $analytics = $agent->request($site, 'GET', 'analytics-summary');

        return response()->json([
            'data' => [
                'policy' => $policy['data'] ?? $policy,
                'analytics' => $analytics['data'] ?? $analytics,
            ],
        ]);
    }

    public function updatePolicy(Site $site, Request $request, SiteAgentClient $agent): JsonResponse
    {
        $validated = $request->validate([
            'country_mode' => 'sometimes|string|in:all,kr_only',
            'show_full_ip' => 'sometimes|boolean',
        ]);

        $result = $agent->request($site, 'PATCH', 'access-policy', $validated);

        return response()->json(['data' => $result['data'] ?? $result]);
    }

    public function storeIp(Site $site, Request $request, SiteAgentClient $agent): JsonResponse
    {
        $validated = $request->validate([
            'ip_address' => 'required|ip|max:45',
            'nickname' => 'required|string|max:100',
            'exclude_from_views' => 'nullable|boolean',
            'block_access' => 'nullable|boolean',
        ]);

        $result = $agent->request($site, 'POST', 'registered-ips', $validated);

        return response()->json(['data' => $result['data'] ?? $result], 201);
    }

    public function updateIp(Site $site, int $ipId, Request $request, SiteAgentClient $agent): JsonResponse
    {
        $validated = $request->validate([
            'ip_address' => 'required|ip|max:45',
            'nickname' => 'required|string|max:100',
            'exclude_from_views' => 'nullable|boolean',
            'block_access' => 'nullable|boolean',
        ]);

        $result = $agent->request($site, 'PUT', 'registered-ips/'.$ipId, $validated);

        return response()->json(['data' => $result['data'] ?? $result]);
    }

    public function updateIpPolicy(Site $site, int $ipId, Request $request, SiteAgentClient $agent): JsonResponse
    {
        $validated = $request->validate([
            'exclude_from_views' => 'sometimes|boolean',
            'block_access' => 'sometimes|boolean',
        ]);

        $result = $agent->request($site, 'PATCH', 'registered-ips/'.$ipId.'/policy', $validated);

        return response()->json(['data' => $result['data'] ?? $result]);
    }

    public function destroyIp(Site $site, int $ipId, SiteAgentClient $agent): JsonResponse
    {
        $agent->request($site, 'DELETE', 'registered-ips/'.$ipId);

        return response()->json(['ok' => true]);
    }

    public function purgeForeignIps(Site $site, SiteAgentClient $agent): JsonResponse
    {
        $result = $agent->request($site, 'DELETE', 'foreign-ip-logs');

        return response()->json([
            'ok' => true,
            'deleted' => (int) ($result['deleted'] ?? 0),
        ]);
    }
}
