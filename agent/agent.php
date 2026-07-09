<?php
/**
 * WormsBro 범용 에이전트 (PHP 서버 어디든 설치 가능)
 *
 * 설치:
 *   1. 이 파일을 A사이트 서버에 업로드 (예: /var/www/agent/agent.php)
 *   2. nginx/apache에서 /agent/ 경로로 연결
 *   3. WORMSBRO_AGENT_TOKEN 환경변수 또는 아래 TOKEN 상수 설정
 *   4. wormsbro.store 관리 콘솔에 agent_url + api_token 등록
 *
 * Laravel / WordPress / 정적 사이트 모두 동일하게 사용 가능
 */

declare(strict_types=1);

require_once __DIR__.'/wormsbro-laravel-bridge.php';

header('Content-Type: application/json; charset=utf-8');

const TOKEN = 'CHANGE_ME_TO_RANDOM_SECRET';
const ACCESS_LOG = '/var/log/nginx/access.log'; // 환경에 맞게 수정
const CLIENT_ERRORS_FILE = '/tmp/wormsbro-client-errors.json';

$authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
$token = str_starts_with($authHeader, 'Bearer ') ? substr($authHeader, 7) : '';
$expected = getenv('WORMSBRO_AGENT_TOKEN') ?: TOKEN;

if ($token === '' || ! hash_equals($expected, $token)) {
    http_response_code(401);
    echo json_encode(['error' => 'Unauthorized']);
    exit;
}

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/';
$path = trim($path, '/');
$agentPath = preg_replace('#^(?:.*/)?(?:agent|wormsbro-agent)/?#', '', $path) ?? '';
$segments = $agentPath !== '' ? explode('/', $agentPath) : [];
$endpoint = $segments[0] ?? '';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$body = in_array($method, ['POST', 'PUT', 'PATCH'], true)
    ? json_decode((string) file_get_contents('php://input'), true)
    : null;
$body = is_array($body) ? $body : null;

match ($endpoint) {
    'health' => respond(health()),
    'traffic' => respond(traffic()),
    'logs' => respond(logs()),
    'client-errors' => respond(clientErrors()),
    'access-policy' => respondJson(wormsbroProxyLaravel($method === 'PATCH' ? 'PATCH' : 'GET', 'access-policy', $method === 'PATCH' ? $body : null)),
    'analytics-summary' => respondJson(wormsbroProxyLaravel('GET', 'analytics-summary')),
    'foreign-ip-logs' => respondJson(wormsbroProxyLaravel('DELETE', 'foreign-ip-logs')),
    'registered-ips' => respondJson(handleRegisteredIpsRoute($method, $segments, $body)),
    default => respond([
        'status' => 'ok',
        'agent' => 'wormsbro-agent/1.0',
        'endpoints' => ['health', 'traffic', 'logs', 'client-errors', 'access-policy', 'analytics-summary', 'foreign-ip-logs', 'registered-ips'],
    ]),
};

function respondJson(array $data): void
{
    if (isset($data['message']) && ! isset($data['data']) && ! isset($data['ok'])) {
        http_response_code(422);
    }

    respond($data);
}

/** @param list<string> $segments @param array<string, mixed>|null $body */
function handleRegisteredIpsRoute(string $method, array $segments, ?array $body): array
{
    $id = $segments[1] ?? null;
    $action = $segments[2] ?? null;

    if ($method === 'POST' && $id === null) {
        return wormsbroProxyLaravel('POST', 'registered-ips', $body);
    }

    if ($id !== null && $action === 'policy' && $method === 'PATCH') {
        return wormsbroDispatchToLaravel('PATCH', '/api/wormsbro/registered-ips/'.$id.'/policy', $body)
            ?? ['message' => 'Laravel site integration required'];
    }

    if ($id !== null && $action === null && $method === 'PUT') {
        return wormsbroDispatchToLaravel('PUT', '/api/wormsbro/registered-ips/'.$id, $body)
            ?? ['message' => 'Laravel site integration required'];
    }

    if ($id !== null && $action === null && $method === 'DELETE') {
        return wormsbroDispatchToLaravel('DELETE', '/api/wormsbro/registered-ips/'.$id, null)
            ?? ['message' => 'Laravel site integration required'];
    }

    return ['message' => 'Method not allowed', 'status' => 'error'];
}

function respond(array $data): void
{
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function health(): array
{
    return [
        'status' => 'ok',
        'php' => PHP_VERSION,
        'disk_free_mb' => round(disk_free_space('/') / 1024 / 1024),
        'disk_total_mb' => round(disk_total_space('/') / 1024 / 1024),
        'load' => function_exists('sys_getloadavg') ? sys_getloadavg() : null,
        'time' => date('c'),
    ];
}

function traffic(): array
{
    $logFile = getenv('WORMSBRO_ACCESS_LOG') ?: ACCESS_LOG;

    if (! is_readable($logFile)) {
        return [
            'source' => 'agent',
            'error' => 'access log 읽기 불가',
            'log_file' => $logFile,
            'requests_today' => 0,
            'unique_visitors_today' => 0,
        ];
    }

    $today = date('d/M/Y');
    $requestsToday = 0;
    $ips = [];
    $paths = [];
    $bytes = 0;

    $handle = fopen($logFile, 'r');
    if (! $handle) {
        return ['source' => 'agent', 'error' => 'log open failed'];
    }

    // 최근 50MB만 읽기 (대용량 로그 대비)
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
    foreach (array_slice($paths, 0, 10, true) as $p => $c) {
        $topPaths[] = ['path' => $p, 'hits' => $c];
    }

    return [
        'source' => 'agent',
        'requests_today' => $requestsToday,
        'unique_visitors_today' => count($ips),
        'bandwidth_mb_today' => round($bytes / 1024 / 1024, 2),
        'top_paths' => $topPaths,
    ];
}

function logs(): array
{
    $candidates = [
        '/var/log/nginx/error.log',
        '/var/log/apache2/error.log',
        ini_get('error_log') ?: '',
    ];

    $lines = (int) ($_GET['lines'] ?? 50);
    $errors = [];
    $errorCount = 0;

    foreach ($candidates as $file) {
        if ($file === '' || ! is_readable($file)) {
            continue;
        }

        $content = tail($file, $lines);
        foreach (explode("\n", $content) as $line) {
            $line = trim($line);
            if ($line === '') {
                continue;
            }
            if (! isActionableErrorLine($line)) {
                continue;
            }
            $errorCount++;
            $errors[] = $line;
        }
        break;
    }

    return [
        'error_count' => $errorCount,
        'recent_errors' => array_slice($errors, -20),
    ];
}

function isActionableErrorLine(string $line): bool
{
    if (preg_match('/access forbidden by rule|client denied|Primary script unknown|File not found.*favicon\.ico/i', $line)) {
        return false;
    }

    // TLS 1.3 핸드셰이크 실패 — 호환되지 않는 클라이언트(봇·스캐너) 요청, 서버 장애 아님
    if (preg_match('/SSL_do_handshake\(\) failed.*(?:bad key share|wrong version number|no shared cipher|sslv3 alert handshake failure)/i', $line)) {
        return false;
    }

    return (bool) preg_match('/(error|fatal|critical|emerg)/i', $line);
}

function tail(string $file, int $lines): string
{
    $data = file($file, FILE_IGNORE_NEW_LINES);
    if ($data === false) {
        return '';
    }

    return implode("\n", array_slice($data, -$lines));
}

function clientErrors(): array
{
    $file = getenv('WORMSBRO_CLIENT_ERRORS_FILE') ?: CLIENT_ERRORS_FILE;
    $limit = min(50, max(1, (int) ($_GET['limit'] ?? 20)));

    if (! is_readable($file)) {
        return [
            'error_count' => 0,
            'recent_errors' => [],
            'source' => $file,
        ];
    }

    $decoded = json_decode((string) file_get_contents($file), true);
    $errors = is_array($decoded['errors'] ?? null) ? $decoded['errors'] : [];
    $errors = array_reverse($errors);
    $recent = array_slice($errors, 0, $limit);

    return [
        'error_count' => count($errors),
        'recent_errors' => $recent,
        'source' => $file,
    ];
}
