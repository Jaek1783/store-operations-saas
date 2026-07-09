<?php

declare(strict_types=1);

/**
 * WormsBro 에이전트 → Laravel 앱 내부 API 브릿지
 */
function wormsbroLaravelRoot(): ?string
{
    $root = getenv('WORMSBRO_LARAVEL_ROOT') ?: null;
    if ($root && is_file($root.'/bootstrap/app.php')) {
        return rtrim($root, '/');
    }

    $candidates = [
        dirname(__DIR__).'/bsbl',
        '/var/www/bsbl',
    ];

    foreach ($candidates as $candidate) {
        if (is_file($candidate.'/bootstrap/app.php')) {
            return $candidate;
        }
    }

    return null;
}

/** @return array<string, mixed>|null */
function wormsbroDispatchToLaravel(string $method, string $uri, ?array $json = null): ?array
{
    $root = wormsbroLaravelRoot();
    if ($root === null) {
        return null;
    }

    static $kernel = null;
    if ($kernel === null) {
        require_once $root.'/vendor/autoload.php';
        $app = require $root.'/bootstrap/app.php';
        $kernel = $app->make(Illuminate\Contracts\Http\Kernel::class);
    }

    $content = $json !== null ? json_encode($json, JSON_UNESCAPED_UNICODE) : null;
    $server = [
        'HTTP_ACCEPT' => 'application/json',
        'HTTP_AUTHORIZATION' => $_SERVER['HTTP_AUTHORIZATION'] ?? '',
    ];

    if ($content !== null) {
        $server['CONTENT_TYPE'] = 'application/json';
    }

    $request = Illuminate\Http\Request::create($uri, $method, [], [], [], $server, $content);
    $response = $kernel->handle($request);
    $kernel->terminate($request, $response);

    $decoded = json_decode((string) $response->getContent(), true);

    return is_array($decoded) ? $decoded : ['message' => 'Invalid Laravel response'];
}

/** @return array<string, mixed> */
function wormsbroAccessPolicyFallback(): array
{
    $file = getenv('WORMSBRO_ACCESS_POLICY_FILE') ?: '/tmp/wormsbro-access-policy.json';
    $data = is_readable($file)
        ? json_decode((string) file_get_contents($file), true)
        : null;

    return [
        'data' => [
            'country_mode' => is_array($data) ? ($data['country_mode'] ?? 'all') : 'all',
            'show_full_ip' => is_array($data) ? (bool) ($data['show_full_ip'] ?? false) : false,
            'registered_ips' => is_array($data) ? ($data['registered_ips'] ?? []) : [],
            'capabilities' => [
                'country_restriction' => false,
                'page_view_tracking' => false,
                'registered_ip_policies' => true,
            ],
        ],
    ];
}

/** @param array<string, mixed> $payload */
function wormsbroSaveAccessPolicyFallback(array $payload): array
{
    $file = getenv('WORMSBRO_ACCESS_POLICY_FILE') ?: '/tmp/wormsbro-access-policy.json';
    $current = is_readable($file)
        ? json_decode((string) file_get_contents($file), true)
        : [];
    $current = is_array($current) ? $current : [];

    if (isset($payload['country_mode'])) {
        $current['country_mode'] = $payload['country_mode'] === 'kr_only' ? 'kr_only' : 'all';
    }

    if (array_key_exists('show_full_ip', $payload)) {
        $current['show_full_ip'] = (bool) $payload['show_full_ip'];
    }

    file_put_contents($file, json_encode($current, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));

    return wormsbroAccessPolicyFallback();
}

/** @return array<string, mixed> */
function wormsbroProxyLaravel(string $method, string $endpoint, ?array $json = null): array
{
    $response = wormsbroDispatchToLaravel($method, '/api/wormsbro/'.$endpoint, $json);
    if ($response !== null) {
        return $response;
    }

    return match ($endpoint) {
        'access-policy' => $method === 'PATCH' && $json !== null
            ? wormsbroSaveAccessPolicyFallback($json)
            : wormsbroAccessPolicyFallback(),
        'analytics-summary' => ['data' => ['today_unique_views' => 0, 'today_total_hits' => 0, 'month_unique_views' => 0, 'month_total_hits' => 0]],
        default => ['message' => 'Laravel site integration required for this endpoint', 'status' => 'unsupported'],
    };
}
