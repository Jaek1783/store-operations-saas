<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Server;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ServerController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Server::orderBy('name')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'host' => 'required|string|max:255',
            'type' => 'nullable|string|in:physical,virtual,cloud',
            'status' => 'nullable|string|in:online,offline,maintenance',
            'region' => 'nullable|string|max:100',
            'notes' => 'nullable|string',
        ]);

        return response()->json(['data' => Server::create($validated)], 201);
    }

    public function update(Request $request, Server $server): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'host' => 'sometimes|string|max:255',
            'type' => 'nullable|string|in:physical,virtual,cloud',
            'status' => 'sometimes|string|in:online,offline,maintenance',
            'region' => 'nullable|string|max:100',
            'notes' => 'nullable|string',
        ]);

        $server->update($validated);

        return response()->json(['data' => $server->fresh()]);
    }

    public function destroy(Server $server): JsonResponse
    {
        $server->delete();

        return response()->json(['message' => 'deleted']);
    }
}
