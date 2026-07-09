<?php

namespace App\Services\Monitoring;

use App\Models\Incident;
use App\Models\LogDismissal;
use App\Models\Site;
use Illuminate\Support\Carbon;

class LogDismissalService
{
    /** @return list<string> */
    public function fingerprints(Site $site, string $section): array
    {
        return LogDismissal::query()
            ->where('site_id', $site->id)
            ->where('section', $section)
            ->pluck('fingerprint')
            ->all();
    }

    public function dismiss(Site $site, string $section, string $fingerprint): void
    {
        LogDismissal::query()->firstOrCreate([
            'site_id' => $site->id,
            'section' => $section,
            'fingerprint' => $fingerprint,
        ]);
    }

    /** @param array{section: string, fingerprint: string, title: string, description?: string|null, occurred_at?: string|null, severity?: string} $payload */
    public function resolve(Site $site, array $payload): Incident
    {
        $section = $payload['section'];
        $fingerprint = $payload['fingerprint'];

        $this->dismiss($site, $section, $fingerprint);

        $occurrenceNumber = Incident::query()
            ->where('site_id', $site->id)
            ->where('log_section', $section)
            ->where('log_fingerprint', $fingerprint)
            ->count() + 1;

        $occurredAt = filled($payload['occurred_at'] ?? null)
            ? Carbon::parse($payload['occurred_at'])
            : now();

        return Incident::create([
            'site_id' => $site->id,
            'source_key' => "log-history:{$section}:{$fingerprint}:{$occurrenceNumber}",
            'log_section' => $section,
            'log_fingerprint' => $fingerprint,
            'title' => $payload['title'],
            'description' => $payload['description'] ?? null,
            'severity' => $payload['severity'] ?? 'medium',
            'status' => 'resolved',
            'occurred_at' => $occurredAt,
            'occurrence_number' => $occurrenceNumber,
            'resolved_at' => now(),
        ]);
    }

    public static function fingerprint(string $value): string
    {
        return md5(self::normalizeLogLine($value));
    }

    /** @param array<string, mixed> $error */
    public static function clientErrorFingerprint(array $error): string
    {
        return (string) ($error['id'] ?? self::fingerprint(
            ($error['message'] ?? '').'|'.($error['source'] ?? '').'|'.($error['line'] ?? '')
        ));
    }

    /**
     * @param  list<mixed>  $errors
     * @return array{active: list<array<string, mixed>>, dismissed: list<array<string, mixed>>}
     */
    public function partitionClientErrors(Site $site, array $errors): array
    {
        $dismissed = $this->fingerprints($site, 'client_errors');
        $active = [];
        $dismissedItems = [];

        foreach ($errors as $error) {
            if (! is_array($error)) {
                continue;
            }

            if (in_array(self::clientErrorFingerprint($error), $dismissed, true)) {
                $dismissedItems[] = $error;
            } else {
                $active[] = $error;
            }
        }

        return ['active' => $active, 'dismissed' => $dismissedItems];
    }

    public function syncLatestMetricClientErrors(Site $site): void
    {
        $metric = $site->latestMetric;
        if (! $metric) {
            return;
        }

        $errors = $metric->errors;
        $clientErrors = $errors['data']['client_errors'] ?? null;
        if (! is_array($clientErrors)) {
            return;
        }

        $partition = $this->partitionClientErrors($site, $clientErrors['recent_errors'] ?? []);
        $activeCount = count($partition['active']);
        $dismissedCount = count($partition['dismissed']);

        $issues = array_values(array_filter(
            $errors['issues'] ?? [],
            fn (string $issue) => ! str_contains($issue, '프론트엔드 콘솔 에러')
        ));

        if ($activeCount > 0) {
            $issues[] = "프론트엔드 콘솔 에러 {$activeCount}건";
        }

        $errors['issues'] = $issues;
        $errors['data']['client_errors'] = array_merge($clientErrors, [
            'recent_errors' => $partition['active'],
            'error_count' => $activeCount,
            'dismissed_count' => $dismissedCount,
            'dismissed_errors' => $partition['dismissed'],
        ]);

        $metric->update(['errors' => $errors]);
    }

    /** nginx 등 로그에서 시각·PID·클라이언트 IP 등 가변 부분을 제거해 동일 유형을 묶습니다. */
    public static function normalizeLogLine(string $line): string
    {
        $normalized = preg_replace(
            '/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2} \[(?:error|crit|warn|alert|emerg)\] \d+#\d+: \*\d+ /',
            '',
            $line
        ) ?? $line;

        $normalized = preg_replace('/, client: [^,]+/', '', $normalized) ?? $normalized;
        $normalized = preg_replace('/, server: .+$/', '', $normalized) ?? $normalized;

        return trim($normalized);
    }
}
