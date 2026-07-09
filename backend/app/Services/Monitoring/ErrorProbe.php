<?php

namespace App\Services\Monitoring;

use App\Models\Site;
use Illuminate\Support\Facades\Http;

class ErrorProbe
{
    public function __construct(
        private LogDismissalService $dismissals,
    ) {}

    public function probe(Site $site): array
    {
        $baseUrl = rtrim($site->url, '/');
        $issues = [];
        $score = 100;
        $checks = [];

        $paths = ['/' => '홈페이지'];
        $home = $this->checkUrl($baseUrl);
        $checks[] = $home;

        if ($home['status'] === 0) {
            $issues[] = '사이트 접속 불가: '.$home['error'];
            $score = 0;
        } elseif ($home['status'] >= 500) {
            $issues[] = "서버 오류 (HTTP {$home['status']})";
            $score -= 50;
        } elseif ($home['status'] >= 400) {
            $issues[] = "클라이언트 오류 (HTTP {$home['status']})";
            $score -= 30;
        }

        $ssl = $this->checkSsl($baseUrl);
        if ($ssl) {
            if (! ($ssl['enabled'] ?? false)) {
                $issues[] = 'HTTPS(SSL) 미사용';
                $score -= 40;
            } elseif (! ($ssl['valid'] ?? false)) {
                $issues[] = 'SSL 인증서 문제: '.($ssl['reason'] ?? '알 수 없음');
                $score -= 30;
            } elseif (($ssl['days_left'] ?? 999) <= 0) {
                $issues[] = 'SSL 인증서 만료됨';
                $score -= 40;
            } elseif (($ssl['days_left'] ?? 999) <= 30) {
                $issues[] = "SSL 만료 임박 ({$ssl['days_left']}일 / 약 {$ssl['months_left']}개월 남음)";
                $score -= 20;
            } elseif (($ssl['days_left'] ?? 999) <= 90) {
                $issues[] = "SSL 갱신 권장 (약 {$ssl['months_left']}개월 남음)";
                $score -= 10;
            }
        }

        $agentLogs = $this->fetchAgentLogs($site);
        if ($agentLogs !== null) {
            $checks[] = ['type' => 'agent_logs', 'data' => $agentLogs];
            if (($agentLogs['error_count'] ?? 0) > 0) {
                $issues[] = "에이전트 보고 오류 {$agentLogs['error_count']}건";
                $score -= min(40, $agentLogs['error_count'] * 5);
            }
        }

        $clientErrors = $this->fetchClientErrors($site);
        if ($clientErrors !== null) {
            $clientErrors = $this->applyClientErrorDismissals($site, $clientErrors);
            $checks[] = ['type' => 'client_errors', 'data' => $clientErrors];
            $activeClientErrors = (int) ($clientErrors['error_count'] ?? 0);
            if ($activeClientErrors > 0) {
                $issues[] = "프론트엔드 콘솔 에러 {$activeClientErrors}건";
                $score -= min(30, $activeClientErrors * 3);
            }
        }

        $score = max(0, $score);

        return [
            'score' => $score,
            'status' => $score >= 80 ? 'good' : ($score >= 50 ? 'warning' : 'error'),
            'issues' => $issues,
            'data' => [
                'http' => $home,
                'ssl' => $ssl,
                'agent' => $agentLogs,
                'client_errors' => $clientErrors,
                'paths_checked' => array_keys($paths),
            ],
        ];
    }

    private function checkUrl(string $url): array
    {
        $start = microtime(true);

        try {
            $response = Http::timeout(15)
                ->withHeaders(['User-Agent' => 'WormsBro-Monitor/1.0'])
                ->get($url);

            return [
                'url' => $url,
                'status' => $response->status(),
                'response_ms' => (int) round((microtime(true) - $start) * 1000),
                'ok' => $response->successful(),
            ];
        } catch (\Throwable $e) {
            return [
                'url' => $url,
                'status' => 0,
                'response_ms' => (int) round((microtime(true) - $start) * 1000),
                'ok' => false,
                'error' => $e->getMessage(),
            ];
        }
    }

    private function checkSsl(string $url): ?array
    {
        $host = parse_url($url, PHP_URL_HOST);
        if (! $host) {
            return null;
        }

        if (! str_starts_with($url, 'https://')) {
            return [
                'enabled' => false,
                'valid' => false,
                'host' => $host,
                'reason' => 'HTTPS 미사용',
            ];
        }

        $context = stream_context_create([
            'ssl' => [
                'capture_peer_cert' => true,
                'verify_peer' => true,
                'verify_peer_name' => true,
            ],
        ]);

        $client = @stream_socket_client(
            "ssl://{$host}:443",
            $errno,
            $errstr,
            10,
            STREAM_CLIENT_CONNECT,
            $context
        );

        if (! $client) {
            return [
                'enabled' => true,
                'valid' => false,
                'host' => $host,
                'reason' => $errstr ?: 'SSL 연결 실패',
            ];
        }

        $params = stream_context_get_params($client);
        $crypto = stream_get_meta_data($client)['crypto'] ?? [];
        fclose($client);

        $cert = $params['options']['ssl']['peer_certificate'] ?? null;
        if (! $cert) {
            return [
                'enabled' => true,
                'valid' => false,
                'host' => $host,
                'reason' => '인증서 정보 없음',
            ];
        }

        $parsed = openssl_x509_parse($cert);
        $issuedAt = $parsed['validFrom_time_t'] ?? null;
        $expiresAt = $parsed['validTo_time_t'] ?? null;
        $daysLeft = $expiresAt ? (int) floor(($expiresAt - time()) / 86400) : null;
        $monthsLeft = $daysLeft !== null ? round($daysLeft / 30, 1) : null;

        $issuer = $parsed['issuer'] ?? [];
        $subject = $parsed['subject'] ?? [];

        return [
            'enabled' => true,
            'valid' => $daysLeft === null || $daysLeft > 0,
            'host' => $host,
            'issuer' => $issuer['CN'] ?? $issuer['O'] ?? '알 수 없음',
            'issuer_org' => $issuer['O'] ?? null,
            'subject' => $subject['CN'] ?? $host,
            'issued_at' => $issuedAt ? date('Y-m-d', $issuedAt) : null,
            'expires_at' => $expiresAt ? date('Y-m-d', $expiresAt) : null,
            'days_left' => $daysLeft,
            'months_left' => $monthsLeft,
            'protocol' => $crypto['protocol'] ?? null,
            'san_domains' => $this->extractSanDomains($parsed),
        ];
    }

    private function extractSanDomains(array $parsed): array
    {
        $sans = $parsed['extensions']['subjectAltName'] ?? '';
        if ($sans === '') {
            return [];
        }

        $domains = [];
        foreach (explode(',', $sans) as $part) {
            $part = trim($part);
            if (str_starts_with($part, 'DNS:')) {
                $domains[] = trim(substr($part, 4));
            }
        }

        return $domains;
    }

    private function fetchAgentLogs(Site $site): ?array
    {
        if (! $site->agent_url || ! $site->api_token) {
            return null;
        }

        try {
            $response = Http::timeout(10)
                ->withToken($site->api_token)
                ->get(rtrim($site->agent_url, '/').'/logs', ['lines' => 50]);

            if (! $response->successful()) {
                return ['available' => false, 'status' => $response->status()];
            }

            return array_merge(['available' => true], $response->json());
        } catch (\Throwable $e) {
            return ['available' => false, 'error' => $e->getMessage()];
        }
    }

    private function fetchClientErrors(Site $site): ?array
    {
        if (! $site->agent_url || ! $site->api_token) {
            return null;
        }

        try {
            $response = Http::timeout(10)
                ->withToken($site->api_token)
                ->get(rtrim($site->agent_url, '/').'/client-errors', ['limit' => 50]);

            if (! $response->successful()) {
                return ['available' => false, 'status' => $response->status()];
            }

            return array_merge(['available' => true], $response->json());
        } catch (\Throwable $e) {
            return ['available' => false, 'error' => $e->getMessage()];
        }
    }

    /** @param array<string, mixed> $data */
    private function applyClientErrorDismissals(Site $site, array $data): array
    {
        if (! ($data['available'] ?? true)) {
            return $data;
        }

        $partition = $this->dismissals->partitionClientErrors($site, $data['recent_errors'] ?? []);

        return array_merge($data, [
            'recent_errors' => $partition['active'],
            'error_count' => count($partition['active']),
            'dismissed_count' => count($partition['dismissed']),
            'dismissed_errors' => $partition['dismissed'],
        ]);
    }
}
