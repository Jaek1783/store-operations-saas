<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Incident;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class IncidentController extends Controller
{
    public function index(): JsonResponse
    {
        $incidents = Incident::with('site')->latest()->get();

        return response()->json(['data' => $incidents]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'site_id' => 'nullable|exists:sites,id',
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'severity' => 'nullable|string|in:low,medium,high,critical',
            'status' => 'nullable|string|in:open,investigating,resolved',
        ]);

        $incident = Incident::create($validated);

        return response()->json(['data' => $incident->load('site')], 201);
    }

    public function show(Incident $incident): JsonResponse
    {
        return response()->json(['data' => $incident->load('site')]);
    }

    public function update(Request $request, Incident $incident): JsonResponse
    {
        $validated = $request->validate([
            'site_id' => 'nullable|exists:sites,id',
            'title' => 'sometimes|string|max:255',
            'description' => 'nullable|string',
            'severity' => 'sometimes|string|in:low,medium,high,critical',
            'status' => 'sometimes|string|in:open,investigating,resolved',
            'resolved_at' => 'nullable|date',
        ]);

        if (($validated['status'] ?? null) === 'resolved' && ! isset($validated['resolved_at'])) {
            $validated['resolved_at'] = now();
        }

        $incident->update($validated);

        return response()->json(['data' => $incident->fresh('site')]);
    }

    public function destroy(Incident $incident): JsonResponse
    {
        $incident->delete();

        return response()->json(['message' => 'deleted']);
    }
}
