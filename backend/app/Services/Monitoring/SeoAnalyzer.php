<?php

namespace App\Services\Monitoring;

use Illuminate\Support\Facades\Http;

class SeoAnalyzer
{
    public function analyze(string $baseUrl): array
    {
        $baseUrl = rtrim($baseUrl, '/');
        $issues = [];
        $score = 100;

        $home = $this->fetch($baseUrl);
        if ($home['status'] >= 400) {
            return [
                'score' => 0,
                'status' => 'error',
                'issues' => ["홈페이지 응답 실패 (HTTP {$home['status']})"],
                'data' => ['http_status' => $home['status']],
            ];
        }

        $html = $home['body'];
        $effectiveBase = rtrim($home['effective_url'] ?? $baseUrl, '/');
        $data = [
            'http_status' => $home['status'],
            'response_ms' => $home['response_ms'],
            'effective_url' => $effectiveBase,
            'title' => $this->extractMeta($html, 'title'),
            'description' => $this->extractMeta($html, 'meta', 'name', 'description'),
            'canonical' => $this->extractMeta($html, 'link', 'rel', 'canonical', 'href'),
            'og_title' => $this->extractMeta($html, 'meta', 'property', 'og:title'),
            'og_description' => $this->extractMeta($html, 'meta', 'property', 'og:description'),
            'h1_count' => preg_match_all('/<h1\b[^>]*>/i', $html, $m) ?: 0,
            'robots_txt' => $this->checkRobotsTxt($effectiveBase),
            'sitemap_xml' => $this->checkPath($effectiveBase.'/sitemap.xml'),
            'search_console' => $this->checkSearchConsole($html, $effectiveBase),
        ];

        if (empty($data['title'])) {
            $issues[] = 'title 태그 없음';
            $score -= 20;
        } elseif (mb_strlen($data['title']) < 10 || mb_strlen($data['title']) > 70) {
            $issues[] = 'title 길이 권장 범위 벗어남 (10~70자)';
            $score -= 10;
        }

        if (empty($data['description'])) {
            $issues[] = 'meta description 없음';
            $score -= 20;
        } elseif (mb_strlen($data['description']) < 50 || mb_strlen($data['description']) > 160) {
            $issues[] = 'description 길이 권장 범위 벗어남 (50~160자)';
            $score -= 10;
        }

        if ($data['h1_count'] === 0) {
            $issues[] = 'h1 태그 없음';
            $score -= 15;
        } elseif ($data['h1_count'] > 1) {
            $issues[] = "h1 태그 {$data['h1_count']}개 (1개 권장)";
            $score -= 10;
        }

        if (! $data['robots_txt']['ok']) {
            $issues[] = 'robots.txt 없음 또는 오류';
            $score -= 10;
        }

        if (! $data['sitemap_xml']['ok']) {
            $issues[] = 'sitemap.xml 없음 또는 오류';
            $score -= 10;
        }

        if ($data['response_ms'] > 3000) {
            $issues[] = "페이지 응답 느림 ({$data['response_ms']}ms)";
            $score -= 10;
        }

        if (! ($data['search_console']['connected'] ?? false)) {
            $issues[] = 'Google Search Console 미연결';
            $score -= 5;
        }

        $score = max(0, $score);

        return [
            'score' => $score,
            'status' => $score >= 80 ? 'good' : ($score >= 50 ? 'warning' : 'error'),
            'issues' => $issues,
            'data' => $data,
        ];
    }

    private function fetch(string $url): array
    {
        $start = microtime(true);

        try {
            $response = Http::timeout(15)
                ->withHeaders($this->httpHeaders())
                ->get($url);

            $effectiveUrl = $response->effectiveUri()?->__toString() ?? $url;

            return [
                'status' => $response->status(),
                'body' => $response->body(),
                'response_ms' => (int) round((microtime(true) - $start) * 1000),
                'effective_url' => $this->normalizeBaseUrl($effectiveUrl),
            ];
        } catch (\Throwable $e) {
            return [
                'status' => 0,
                'body' => '',
                'response_ms' => (int) round((microtime(true) - $start) * 1000),
                'error' => $e->getMessage(),
            ];
        }
    }

    private function checkRobotsTxt(string $baseUrl): array
    {
        $last = ['ok' => false, 'status' => 0, 'status_ok' => false, 'content_valid' => false];

        foreach ($this->robotsCandidates($baseUrl) as $url) {
            $last = $this->probeRobotsTxt($url);
            if ($last['ok']) {
                return $last;
            }
        }

        return $last;
    }

    /** @return list<string> */
    private function robotsCandidates(string $baseUrl): array
    {
        $candidates = [$baseUrl.'/robots.txt'];
        $parsed = parse_url($baseUrl);
        $host = $parsed['host'] ?? null;

        if (! $host) {
            return $candidates;
        }

        $scheme = $parsed['scheme'] ?? 'https';
        $port = isset($parsed['port']) ? ':'.$parsed['port'] : '';
        $path = rtrim($parsed['path'] ?? '', '/');

        if (str_starts_with($host, 'www.')) {
            $candidates[] = $scheme.'://'.substr($host, 4).$port.$path.'/robots.txt';
        } else {
            $candidates[] = $scheme.'://www.'.$host.$port.$path.'/robots.txt';
        }

        return array_values(array_unique($candidates));
    }

    private function probeRobotsTxt(string $url): array
    {
        try {
            $response = Http::timeout(10)
                ->withHeaders(array_merge($this->httpHeaders(), [
                    'Accept' => 'text/plain,text/html,*/*',
                ]))
                ->get($url);

            $body = trim($response->body());
            $contentValid = (bool) preg_match('/^User-agent\s*:/im', $body);
            $statusOk = $response->successful();
            $ok = $statusOk || ($contentValid && $response->status() !== 0);

            return [
                'ok' => $ok,
                'status' => $response->status(),
                'status_ok' => $statusOk,
                'content_valid' => $contentValid,
                'url' => $url,
            ];
        } catch (\Throwable $e) {
            return [
                'ok' => false,
                'status' => 0,
                'status_ok' => false,
                'content_valid' => false,
                'url' => $url,
                'error' => $e->getMessage(),
            ];
        }
    }

    private function checkPath(string $url): array
    {
        try {
            $response = Http::timeout(10)
                ->withHeaders($this->httpHeaders())
                ->get($url);

            return [
                'ok' => $response->successful(),
                'status' => $response->status(),
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'status' => 0, 'error' => $e->getMessage()];
        }
    }

    /** @return array<string, string> */
    private function httpHeaders(): array
    {
        return [
            'User-Agent' => 'Mozilla/5.0 (compatible; WormsBro-Monitor/1.0; +https://wormsbro.store)',
        ];
    }

    private function normalizeBaseUrl(string $url): string
    {
        $parts = parse_url($url);
        if (! ($parts['scheme'] ?? null) || ! ($parts['host'] ?? null)) {
            return rtrim($url, '/');
        }

        $port = isset($parts['port']) ? ':'.$parts['port'] : '';

        return rtrim(($parts['scheme'] ?? 'https').'://'.($parts['host'] ?? '').$port, '/');
    }

    /** @return array{connected: bool, method: string|null, token_hint: string|null, detail?: string|null} */
    private function checkSearchConsole(string $html, string $baseUrl): array
    {
        $metaToken = $this->extractMeta($html, 'meta', 'name', 'google-site-verification');
        if ($metaToken) {
            return [
                'connected' => true,
                'method' => 'meta',
                'token_hint' => $this->maskVerificationToken($metaToken),
            ];
        }

        $htmlFile = $this->checkGoogleVerificationHtmlFile($html, $baseUrl);
        if ($htmlFile['connected']) {
            return $htmlFile;
        }

        $dns = $this->checkGoogleVerificationDns($baseUrl);
        if ($dns['connected']) {
            return $dns;
        }

        return [
            'connected' => false,
            'method' => null,
            'token_hint' => null,
        ];
    }

    /** @return array{connected: bool, method: string|null, token_hint: string|null, detail?: string|null} */
    private function checkGoogleVerificationHtmlFile(string $html, string $baseUrl): array
    {
        if (! preg_match_all('/google[a-z0-9-]+\.html/i', $html, $matches)) {
            return ['connected' => false, 'method' => null, 'token_hint' => null];
        }

        foreach (array_unique($matches[0]) as $filename) {
            $probe = $this->checkPath($baseUrl.'/'.ltrim($filename, '/'));
            if (! $probe['ok']) {
                continue;
            }

            try {
                $response = Http::timeout(10)
                    ->withHeaders($this->httpHeaders())
                    ->get($baseUrl.'/'.ltrim($filename, '/'));

                if ($response->successful() && str_contains($response->body(), 'google-site-verification')) {
                    return [
                        'connected' => true,
                        'method' => 'html_file',
                        'token_hint' => $filename,
                        'detail' => $filename,
                    ];
                }
            } catch (\Throwable) {
                continue;
            }
        }

        return ['connected' => false, 'method' => null, 'token_hint' => null];
    }

    /** @return array{connected: bool, method: string|null, token_hint: string|null, detail?: string|null} */
    private function checkGoogleVerificationDns(string $baseUrl): array
    {
        $host = parse_url($baseUrl, PHP_URL_HOST);
        if (! is_string($host) || $host === '') {
            return ['connected' => false, 'method' => null, 'token_hint' => null];
        }

        if (! function_exists('dns_get_record')) {
            return ['connected' => false, 'method' => null, 'token_hint' => null];
        }

        $records = @dns_get_record($host, DNS_TXT);
        if (! is_array($records)) {
            return ['connected' => false, 'method' => null, 'token_hint' => null];
        }

        foreach ($records as $record) {
            $txt = $record['txt'] ?? null;
            if (! is_string($txt) || ! str_starts_with($txt, 'google-site-verification=')) {
                continue;
            }

            $token = substr($txt, strlen('google-site-verification='));

            return [
                'connected' => true,
                'method' => 'dns',
                'token_hint' => $this->maskVerificationToken($token),
            ];
        }

        return ['connected' => false, 'method' => null, 'token_hint' => null];
    }

    private function maskVerificationToken(string $token): string
    {
        $token = trim($token);
        if ($token === '') {
            return '—';
        }

        if (mb_strlen($token) <= 8) {
            return str_repeat('*', mb_strlen($token));
        }

        return mb_substr($token, 0, 4).'…'.mb_substr($token, -4);
    }

    private function extractMeta(
        string $html,
        string $tag,
        ?string $attr = null,
        ?string $value = null,
        string $contentAttr = 'content'
    ): ?string {
        if ($tag === 'title' && preg_match('/<title[^>]*>(.*?)<\/title>/is', $html, $m)) {
            return trim(html_entity_decode(strip_tags($m[1])));
        }

        if ($attr && $value) {
            $pattern = sprintf(
                '/<%s[^>]*%s\s*=\s*["\']%s["\'][^>]*%s\s*=\s*["\']([^"\']*)["\'][^>]*>/i',
                preg_quote($tag, '/'),
                preg_quote($attr, '/'),
                preg_quote($value, '/'),
                preg_quote($contentAttr, '/')
            );

            if (preg_match($pattern, $html, $m)) {
                return trim(html_entity_decode($m[1]));
            }

            // href before rel
            $patternAlt = sprintf(
                '/<%s[^>]*%s\s*=\s*["\']([^"\']*)["\'][^>]*%s\s*=\s*["\']%s["\'][^>]*>/i',
                preg_quote($tag, '/'),
                preg_quote($contentAttr, '/'),
                preg_quote($attr, '/'),
                preg_quote($value, '/')
            );

            if (preg_match($patternAlt, $html, $m)) {
                return trim(html_entity_decode($m[1]));
            }
        }

        return null;
    }
}
