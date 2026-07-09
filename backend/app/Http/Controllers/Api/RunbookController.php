<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Runbook;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RunbookController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Runbook::latest()->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'category' => 'nullable|string|max:100',
            'content' => 'required|string',
        ]);

        return response()->json(['data' => Runbook::create($validated)], 201);
    }

    public function update(Request $request, Runbook $runbook): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'sometimes|string|max:255',
            'category' => 'nullable|string|max:100',
            'content' => 'sometimes|string',
        ]);

        $runbook->update($validated);

        return response()->json(['data' => $runbook->fresh()]);
    }

    public function destroy(Runbook $runbook): JsonResponse
    {
        $runbook->delete();

        return response()->json(['message' => 'deleted']);
    }
}
