<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Document;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DocumentController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Document::latest()->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'category' => 'nullable|string|max:100',
            'content' => 'nullable|string',
            'url' => 'nullable|url|max:500',
            'version' => 'nullable|string|max:50',
        ]);

        return response()->json(['data' => Document::create($validated)], 201);
    }

    public function show(Document $document): JsonResponse
    {
        return response()->json(['data' => $document]);
    }

    public function update(Request $request, Document $document): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'sometimes|string|max:255',
            'category' => 'nullable|string|max:100',
            'content' => 'nullable|string',
            'url' => 'nullable|url|max:500',
            'version' => 'nullable|string|max:50',
        ]);

        $document->update($validated);

        return response()->json(['data' => $document->fresh()]);
    }

    public function destroy(Document $document): JsonResponse
    {
        $document->delete();

        return response()->json(['message' => 'deleted']);
    }
}
