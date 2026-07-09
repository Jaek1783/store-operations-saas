<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MaintenanceWindow;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MaintenanceWindowController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => MaintenanceWindow::orderBy('starts_at')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'starts_at' => 'required|date',
            'ends_at' => 'required|date|after:starts_at',
            'status' => 'nullable|string|in:scheduled,in_progress,completed,cancelled',
        ]);

        return response()->json(['data' => MaintenanceWindow::create($validated)], 201);
    }

    public function update(Request $request, MaintenanceWindow $maintenanceWindow): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'sometimes|string|max:255',
            'description' => 'nullable|string',
            'starts_at' => 'sometimes|date',
            'ends_at' => 'sometimes|date',
            'status' => 'sometimes|string|in:scheduled,in_progress,completed,cancelled',
        ]);

        $maintenanceWindow->update($validated);

        return response()->json(['data' => $maintenanceWindow->fresh()]);
    }

    public function destroy(MaintenanceWindow $maintenanceWindow): JsonResponse
    {
        $maintenanceWindow->delete();

        return response()->json(['message' => 'deleted']);
    }
}
