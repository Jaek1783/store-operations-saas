<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BackupRecord;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BackupRecordController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => BackupRecord::with('site')->latest('backed_up_at')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'site_id' => 'nullable|exists:sites,id',
            'name' => 'required|string|max:255',
            'type' => 'nullable|string|in:full,incremental,snapshot',
            'size' => 'nullable|string|max:100',
            'status' => 'nullable|string|in:success,failed,in_progress',
            'backed_up_at' => 'nullable|date',
        ]);

        if (! isset($validated['backed_up_at'])) {
            $validated['backed_up_at'] = now();
        }

        return response()->json(['data' => BackupRecord::create($validated)->load('site')], 201);
    }

    public function destroy(BackupRecord $backupRecord): JsonResponse
    {
        $backupRecord->delete();

        return response()->json(['message' => 'deleted']);
    }
}
