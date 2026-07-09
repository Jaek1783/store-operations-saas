<?php

declare(strict_types=1);

if (! defined('ABSPATH')) {
    exit;
}

final class WormsBro_Agent_Handlers
{
    /** @return array<string, mixed> */
    public static function dispatch(string $method, string $subpath, ?array $body): array
    {
        $segments = $subpath === '' ? [] : explode('/', trim($subpath, '/'));
        $endpoint = $segments[0] ?? '';

        return match ($endpoint) {
            '' => [
                'status' => 'ok',
                'agent' => 'wormsbro-wordpress/1.0',
                'endpoints' => [
                    'health', 'traffic', 'logs', 'client-errors',
                    'access-policy', 'analytics-summary', 'foreign-ip-logs', 'registered-ips',
                ],
            ],
            'health' => self::health(),
            'traffic' => self::traffic(),
            'logs' => self::logs(),
            'client-errors' => self::clientErrors(),
            'access-policy' => self::accessPolicy($method, $body),
            'analytics-summary' => self::analyticsSummary(),
            'foreign-ip-logs' => $method === 'DELETE'
                ? ['ok' => true, 'deleted' => 0, 'message' => 'WordPress 플러그인에서는 페이지뷰 DB가 없어 삭제 대상이 없습니다.']
                : ['message' => 'Method not allowed'],
            'registered-ips' => self::registeredIps($method, $segments, $body),
            default => ['message' => 'Unknown endpoint', 'status' => 'error'],
        };
    }

    /** @return array<string, mixed> */
    private static function health(): array
    {
        $upload = wp_upload_dir();

        return [
            'status' => 'ok',
            'php' => PHP_VERSION,
            'wordpress' => get_bloginfo('version'),
            'disk_free_mb' => @disk_free_space(ABSPATH) !== false
                ? (int) round(disk_free_space(ABSPATH) / 1024 / 1024)
                : null,
            'uploads_free_mb' => isset($upload['basedir']) && @disk_free_space($upload['basedir']) !== false
                ? (int) round(disk_free_space($upload['basedir']) / 1024 / 1024)
                : null,
            'time' => gmdate('c'),
        ];
    }

    /** @return array<string, mixed> */
    private static function traffic(): array
    {
        $logFile = (string) get_option('wormsbro_access_log', '');

        if ($logFile === '' || ! is_readable($logFile)) {
            return [
                'source' => 'agent',
                'error' => 'access log 읽기 불가',
                'log_file' => $logFile ?: '(미설정)',
                'requests_today' => 0,
                'unique_visitors_today' => 0,
            ];
        }

        $today = gmdate('d/M/Y');
        $requestsToday = 0;
        $ips = [];
        $paths = [];
        $bytes = 0;

        $handle = fopen($logFile, 'r');
        if ($handle === false) {
            return ['source' => 'agent', 'error' => 'log open failed'];
        }

        fseek($handle, max(0, filesize($logFile) - 50 * 1024 * 1024));

        while (($line = fgets($handle)) !== false) {
            if (! str_contains($line, $today)) {
                continue;
            }

            $requestsToday++;

            if (preg_match('/^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) (\S+)/', $line, $m)) {
                $ips[$m[1]] = true;
                $paths[$m[4]] = ($paths[$m[4]] ?? 0) + 1;
            }

            if (preg_match('/" (\d{3}) (\d+)/', $line, $m)) {
                $bytes += (int) $m[2];
            }
        }
        fclose($handle);

        arsort($paths);
        $topPaths = [];
        foreach (array_slice($paths, 0, 10, true) as $path => $count) {
            $topPaths[] = ['path' => $path, 'hits' => $count];
        }

        return [
            'source' => 'agent',
            'requests_today' => $requestsToday,
            'unique_visitors_today' => count($ips),
            'bandwidth_mb_today' => round($bytes / 1024 / 1024, 2),
            'top_paths' => $topPaths,
        ];
    }

    /** @return array<string, mixed> */
    private static function logs(): array
    {
        $file = ini_get('error_log') ?: '';
        $lines = isset($_GET['lines']) ? (int) $_GET['lines'] : 50;
        $errors = [];

        if ($file !== '' && is_readable($file)) {
            $content = self::tail($file, $lines);
            foreach (explode("\n", $content) as $line) {
                $line = trim($line);
                if ($line === '') {
                    continue;
                }
                if (preg_match('/(error|fatal|critical|emerg)/i', $line)) {
                    $errors[] = $line;
                }
            }
        }

        return [
            'error_count' => count($errors),
            'recent_errors' => array_slice($errors, -20),
        ];
    }

    /** @return array<string, mixed> */
    private static function clientErrors(): array
    {
        $file = self::clientErrorsFile();
        $limit = min(50, max(1, isset($_GET['limit']) ? (int) $_GET['limit'] : 20));

        if (! is_readable($file)) {
            return ['error_count' => 0, 'recent_errors' => [], 'source' => $file];
        }

        $decoded = json_decode((string) file_get_contents($file), true);
        $errors = is_array($decoded['errors'] ?? null) ? $decoded['errors'] : [];
        $errors = array_reverse($errors);

        return [
            'error_count' => count($errors),
            'recent_errors' => array_slice($errors, 0, $limit),
            'source' => $file,
        ];
    }

    /** @param array<string, mixed>|null $body @return array<string, mixed> */
    private static function accessPolicy(string $method, ?array $body): array
    {
        $file = self::policyFile();
        $data = is_readable($file)
            ? json_decode((string) file_get_contents($file), true)
            : null;
        $data = is_array($data) ? $data : [];

        if ($method === 'PATCH' && is_array($body)) {
            if (isset($body['country_mode'])) {
                $data['country_mode'] = $body['country_mode'] === 'kr_only' ? 'kr_only' : 'all';
            }
            if (array_key_exists('show_full_ip', $body)) {
                $data['show_full_ip'] = (bool) $body['show_full_ip'];
            }
            file_put_contents($file, wp_json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        }

        return [
            'data' => [
                'country_mode' => $data['country_mode'] ?? 'all',
                'show_full_ip' => (bool) ($data['show_full_ip'] ?? false),
                'registered_ips' => is_array($data['registered_ips'] ?? null) ? $data['registered_ips'] : [],
                'capabilities' => [
                    'country_restriction' => false,
                    'page_view_tracking' => false,
                    'registered_ip_policies' => true,
                ],
            ],
        ];
    }

    /** @return array<string, mixed> */
    private static function analyticsSummary(): array
    {
        return [
            'data' => [
                'today_unique_views' => 0,
                'today_total_hits' => 0,
                'month_unique_views' => 0,
                'month_total_hits' => 0,
                'foreign_log_count' => 0,
            ],
        ];
    }

    /** @param list<string> $segments @param array<string, mixed>|null $body @return array<string, mixed> */
    private static function registeredIps(string $method, array $segments, ?array $body): array
    {
        $file = self::policyFile();
        $data = is_readable($file)
            ? json_decode((string) file_get_contents($file), true)
            : [];
        $data = is_array($data) ? $data : [];
        $ips = is_array($data['registered_ips'] ?? null) ? $data['registered_ips'] : [];

        if ($method === 'POST' && is_array($body)) {
            $ips[] = [
                'id' => count($ips) + 1,
                'ip_address' => (string) ($body['ip_address'] ?? ''),
                'nickname' => (string) ($body['nickname'] ?? ''),
                'exclude_from_views' => ! empty($body['exclude_from_views']),
                'block_access' => ! empty($body['block_access']),
                'created_at' => gmdate('c'),
            ];
            $data['registered_ips'] = $ips;
            file_put_contents($file, wp_json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));

            return ['data' => end($ips)];
        }

        return ['message' => 'Method not allowed', 'status' => 'error'];
    }

    private static function policyFile(): string
    {
        $upload = wp_upload_dir();
        $dir = trailingslashit($upload['basedir']).'wormsbro';

        if (! is_dir($dir)) {
            wp_mkdir_p($dir);
        }

        return $dir.'/access-policy.json';
    }

    private static function clientErrorsFile(): string
    {
        $upload = wp_upload_dir();
        $dir = trailingslashit($upload['basedir']).'wormsbro';

        if (! is_dir($dir)) {
            wp_mkdir_p($dir);
        }

        return $dir.'/client-errors.json';
    }

    private static function tail(string $file, int $lines): string
    {
        $data = file($file, FILE_IGNORE_NEW_LINES);

        return $data === false ? '' : implode("\n", array_slice($data, -$lines));
    }
}
