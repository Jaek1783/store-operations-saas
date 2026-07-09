<?php

namespace App\Services\Monitoring;

use App\Models\Site;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class SiteAgentClient
{
    /** @param array<string, mixed>|null $payload @return array<string, mixed> */
    public function request(Site $site, string $method, string $endpoint, ?array $payload = null): array
    {
        if (! filled($site->agent_url) || ! filled($site->api_token)) {
            throw new RuntimeException('에이전트 URL과 API 토큰이 등록되지 않았습니다.');
        }

        $url = rtrim($site->agent_url, '/').'/'.ltrim($endpoint, '/');

        try {
            $pending = Http::timeout(20)
                ->withToken($site->api_token)
                ->acceptJson();

            $response = match (strtoupper($method)) {
                'GET' => $pending->get($url, $payload ?? []),
                'POST' => $pending->asJson()->post($url, $payload ?? []),
                'PUT' => $pending->asJson()->put($url, $payload ?? []),
                'PATCH' => $pending->asJson()->patch($url, $payload ?? []),
                'DELETE' => $pending->delete($url),
                default => throw new RuntimeException('Unsupported method: '.$method),
            };
        } catch (\Throwable $e) {
            throw new RuntimeException('에이전트 연결 실패: '.$e->getMessage(), 0, $e);
        }

        return $this->decode($response);
    }

    /** @return array<string, mixed> */
    private function decode(Response $response): array
    {
        $body = $response->json();
        if (! is_array($body)) {
            throw new RuntimeException('에이전트 응답 형식이 올바르지 않습니다.');
        }

        if (! $response->successful()) {
            $message = is_string($body['message'] ?? null)
                ? $body['message']
                : '에이전트 요청 실패 (HTTP '.$response->status().')';
            throw new RuntimeException($message);
        }

        return $body;
    }
}
