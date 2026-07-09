<?php

namespace App\Services\Storage;

use App\Models\Setting;
use App\Models\StorageBucket;
use Illuminate\Support\Facades\Http;

class R2MetricsService
{
    public function getUsage(StorageBucket $bucket): array
    {
        $accountId = $bucket->account_id ?: Setting::where('key', 'cloudflare_account_id')->value('value');

        if ($accountId) {
            $token = Setting::where('key', 'cloudflare_api_token')->value('value');
            if ($token) {
                $fromApi = $this->fetchFromCloudflareApi($accountId, $bucket->bucket_name, $token);
                if ($fromApi !== null) {
                    return $fromApi;
                }
            }
        }

        if ($bucket->access_key_id && $bucket->secret_access_key && $bucket->endpoint) {
            return $this->fetchFromS3Api($bucket);
        }

        return [
            'source' => 'unavailable',
            'payload_size' => null,
            'metadata_size' => null,
            'object_count' => null,
            'total_size' => null,
            'error' => 'Cloudflare API 토큰 또는 S3 액세스 키를 설정해주세요.',
        ];
    }

    private function fetchFromCloudflareApi(string $accountId, string $bucketName, string $token): ?array
    {
        $response = Http::withToken($token)
            ->timeout(15)
            ->get("https://api.cloudflare.com/client/v4/accounts/{$accountId}/r2/buckets/{$bucketName}/usage");

        if (! $response->successful()) {
            return null;
        }

        $result = $response->json('result');
        if (! is_array($result)) {
            return null;
        }

        $payload = (int) ($result['payloadSize'] ?? 0);
        $metadata = (int) ($result['metadataSize'] ?? 0);

        return [
            'source' => 'cloudflare_api',
            'payload_size' => $payload,
            'metadata_size' => $metadata,
            'object_count' => (int) ($result['objectCount'] ?? 0),
            'total_size' => $payload + $metadata,
            'error' => null,
        ];
    }

    private function fetchFromS3Api(StorageBucket $bucket): array
    {
        try {
            $client = new \Aws\S3\S3Client([
                'version' => 'latest',
                'region' => 'auto',
                'endpoint' => $bucket->endpoint,
                'credentials' => [
                    'key' => $bucket->access_key_id,
                    'secret' => $bucket->secret_access_key,
                ],
                'use_path_style_endpoint' => true,
            ]);

            $payload = 0;
            $count = 0;
            $continuationToken = null;

            do {
                $params = ['Bucket' => $bucket->bucket_name];
                if ($continuationToken) {
                    $params['ContinuationToken'] = $continuationToken;
                }

                $result = $client->listObjectsV2($params);
                foreach ($result['Contents'] ?? [] as $object) {
                    $payload += (int) ($object['Size'] ?? 0);
                    $count++;
                }
                $continuationToken = $result['IsTruncated'] ? $result['NextContinuationToken'] : null;
            } while ($continuationToken);

            return [
                'source' => 's3_list',
                'payload_size' => $payload,
                'metadata_size' => null,
                'object_count' => $count,
                'total_size' => $payload,
                'error' => null,
            ];
        } catch (\Throwable $e) {
            return [
                'source' => 's3_list',
                'payload_size' => null,
                'metadata_size' => null,
                'object_count' => null,
                'total_size' => null,
                'error' => $e->getMessage(),
            ];
        }
    }

    public static function formatBytes(?int $bytes): string
    {
        if ($bytes === null) {
            return '—';
        }

        if ($bytes < 1024) {
            return $bytes.' B';
        }

        $units = ['KB', 'MB', 'GB', 'TB'];
        $value = (float) $bytes;

        foreach ($units as $unit) {
            $value /= 1024;
            if ($value < 1024) {
                return round($value, 2).' '.$unit;
            }
        }

        return round($value, 2).' PB';
    }

    public static function parseAccountIdFromEndpoint(?string $endpoint): ?string
    {
        if (! $endpoint) {
            return null;
        }

        if (preg_match('/https?:\/\/([a-f0-9]+)\.r2\.cloudflarestorage\.com/i', $endpoint, $m)) {
            return $m[1];
        }

        return null;
    }
}
