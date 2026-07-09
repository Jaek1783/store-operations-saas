<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Deployment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DeploymentController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Deployment::with('site')->latest('deployed_at')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'site_id' => 'nullable|exists:sites,id',
            'version' => 'required|string|max:100',
            'environment' => 'nullable|string|in:development,staging,production',
            'status' => 'nullable|string|in:pending,success,failed,rolled_back',
            'deployed_at' => 'nullable|date',
            'notes' => 'nullable|string',
        ]);

        if (! isset($validated['deployed_at'])) {
            $validated['deployed_at'] = now();
        }

        return response()->json(['data' => Deployment::create($validated)->load('site')], 201);
    }

    public function destroy(Deployment $deployment): JsonResponse
    {
        $deployment->delete();

        return response()->json(['message' => 'deleted']);
    }
}
