<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Contract;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ContractController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Contract::orderBy('ends_at')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'vendor' => 'required|string|max:255',
            'amount' => 'nullable|numeric|min:0',
            'currency' => 'nullable|string|max:10',
            'starts_at' => 'required|date',
            'ends_at' => 'required|date|after_or_equal:starts_at',
            'renewal_alert_days' => 'nullable|integer|min:1|max:365',
            'notes' => 'nullable|string',
        ]);

        return response()->json(['data' => Contract::create($validated)], 201);
    }

    public function update(Request $request, Contract $contract): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'vendor' => 'sometimes|string|max:255',
            'amount' => 'nullable|numeric|min:0',
            'currency' => 'nullable|string|max:10',
            'starts_at' => 'sometimes|date',
            'ends_at' => 'sometimes|date',
            'renewal_alert_days' => 'nullable|integer|min:1|max:365',
            'notes' => 'nullable|string',
        ]);

        $contract->update($validated);

        return response()->json(['data' => $contract->fresh()]);
    }

    public function destroy(Contract $contract): JsonResponse
    {
        $contract->delete();

        return response()->json(['message' => 'deleted']);
    }
}
