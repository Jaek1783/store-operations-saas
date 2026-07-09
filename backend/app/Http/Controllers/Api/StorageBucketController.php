<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StorageBucket;
use App\Services\Storage\R2MetricsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StorageBucketController extends Controller
{
    public function index(): JsonResponse
    {
        $buckets = StorageBucket::with('site')->orderBy('name')->get();

        return response()->json(['data' => $buckets]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'provider' => 'nullable|string|in:r2,s3',
            'bucket_name' => 'required|string|max:255',
            'account_id' => 'nullable|string|max:100',
            'endpoint' => 'nullable|url|max:500',
            'public_url' => 'nullable|url|max:500',
            'access_key_id' => 'nullable|string|max:500',
            'secret_access_key' => 'nullable|string|max:500',
            'site_id' => 'nullable|exists:sites,id',
            'notes' => 'nullable|string',
        ]);

        if (empty($validated['account_id']) && ! empty($validated['endpoint'])) {
            $validated['account_id'] = R2MetricsService::parseAccountIdFromEndpoint($validated['endpoint']);
        }

        $bucket = StorageBucket::create($validated);

        return response()->json(['data' => $bucket->load('site')], 201);
    }

    public function update(Request $request, StorageBucket $storageBucket): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'bucket_name' => 'sometimes|string|max:255',
            'account_id' => 'nullable|string|max:100',
            'endpoint' => 'nullable|url|max:500',
            'public_url' => 'nullable|url|max:500',
            'access_key_id' => 'nullable|string|max:500',
            'secret_access_key' => 'nullable|string|max:500',
            'site_id' => 'nullable|exists:sites,id',
            'notes' => 'nullable|string',
        ]);

        if (array_key_exists('access_key_id', $validated) && $validated['access_key_id'] === '') {
            unset($validated['access_key_id']);
        }
        if (array_key_exists('secret_access_key', $validated) && $validated['secret_access_key'] === '') {
            unset($validated['secret_access_key']);
        }

        $storageBucket->update($validated);

        return response()->json(['data' => $storageBucket->fresh('site')]);
    }

    public function destroy(StorageBucket $storageBucket): JsonResponse
    {
        $storageBucket->delete();

        return response()->json(['message' => 'deleted']);
    }

    public function usage(StorageBucket $storageBucket, R2MetricsService $metrics): JsonResponse
    {
        $usage = $metrics->getUsage($storageBucket);

        return response()->json([
            'data' => array_merge($usage, [
                'payload_size_human' => R2MetricsService::formatBytes($usage['payload_size']),
                'metadata_size_human' => R2MetricsService::formatBytes($usage['metadata_size']),
                'total_size_human' => R2MetricsService::formatBytes($usage['total_size']),
            ]),
        ]);
    }

    public function usageSummary(R2MetricsService $metrics): JsonResponse
    {
        $buckets = StorageBucket::with('site')->orderBy('name')->get();
        $items = [];
        $totalBytes = 0;
        $totalObjects = 0;

        foreach ($buckets as $bucket) {
            $usage = $metrics->getUsage($bucket);
            if ($usage['total_size']) {
                $totalBytes += $usage['total_size'];
            }
            if ($usage['object_count']) {
                $totalObjects += $usage['object_count'];
            }

            $items[] = [
                'bucket' => $bucket,
                'usage' => array_merge($usage, [
                    'payload_size_human' => R2MetricsService::formatBytes($usage['payload_size']),
                    'metadata_size_human' => R2MetricsService::formatBytes($usage['metadata_size']),
                    'total_size_human' => R2MetricsService::formatBytes($usage['total_size']),
                ]),
            ];
        }

        return response()->json([
            'data' => [
                'buckets' => $items,
                'total_size' => $totalBytes,
                'total_size_human' => R2MetricsService::formatBytes($totalBytes),
                'total_objects' => $totalObjects,
            ],
        ]);
    }
}
