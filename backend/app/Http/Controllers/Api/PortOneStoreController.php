<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PortOneStore;
use App\Support\PortOnePaymentChannelNormalizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PortOneStoreController extends Controller
{
    public function index(): JsonResponse
    {
        $stores = PortOneStore::with(['site', 'parent', 'children.site'])
            ->orderByDesc('is_default')
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $stores]);
    }

    public function store(Request $request): JsonResponse
    {
        $isSubStore = $request->filled('parent_id');

        if ($isSubStore) {
            return $this->storeSubStore($request);
        }

        return $this->storeMainStore($request);
    }

    public function update(Request $request, PortOneStore $portoneStore): JsonResponse
    {
        if ($portoneStore->is_sub_store) {
            return $this->updateSubStore($request, $portoneStore);
        }

        return $this->updateMainStore($request, $portoneStore);
    }

    public function destroy(PortOneStore $portoneStore): JsonResponse
    {
        $portoneStore->delete();

        return response()->json(['message' => 'deleted']);
    }

    private function storeMainStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'store_id' => 'required|string|max:255|unique:portone_stores,store_id',
            'channel_key' => 'nullable|string|max:500',
            'identity_channel_key' => 'nullable|string|max:500',
            'identity_api_secret' => 'nullable|string|max:500',
            'rest_api_key' => 'nullable|string|max:500',
            'rest_api_secret' => 'nullable|string|max:500',
            'api_base' => 'nullable|url|max:500',
            'environment' => 'nullable|string|in:test,live',
            'site_id' => 'nullable|exists:sites,id',
            'is_default' => 'nullable|boolean',
            'notes' => 'nullable|string',
        ]);

        if (empty($validated['api_base'])) {
            $validated['api_base'] = 'https://api.portone.io';
        }

        $store = DB::transaction(function () use ($validated) {
            if (! empty($validated['is_default'])) {
                PortOneStore::query()->update(['is_default' => false]);
            }

            return PortOneStore::create($validated);
        });

        return response()->json(['data' => $store->load(['site', 'children'])], 201);
    }

    private function storeSubStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'parent_id' => 'required|exists:portone_stores,id',
            'sub_store_code' => [
                'required',
                'string',
                'max:255',
                Rule::unique('portone_stores', 'sub_store_code')->where(
                    fn ($q) => $q->where('parent_id', $request->input('parent_id'))
                ),
            ],
            'name' => 'nullable|string|max:255',
            'payment_channels' => 'nullable|array',
            'payment_channels.*.name' => 'required|string|max:255',
            'payment_channels.*.code' => 'required|string|max:255',
            'payment_channels.*.channel_key' => 'nullable|string|max:500',
            'site_id' => 'nullable|exists:sites,id',
            'notes' => 'nullable|string',
        ]);

        $parent = PortOneStore::query()->whereNull('parent_id')->findOrFail($validated['parent_id']);

        if (array_key_exists('payment_channels', $validated)) {
            $validated['payment_channels'] = PortOnePaymentChannelNormalizer::normalize(
                $validated['payment_channels']
            );
        }

        $validated['name'] = filled($validated['name'] ?? null)
            ? $validated['name']
            : "{$parent->name} · {$validated['sub_store_code']}";
        $validated['environment'] = $parent->environment;
        $validated['api_base'] = $parent->api_base;
        $validated['is_default'] = false;
        $validated['store_id'] = 'sub:'.$parent->id.':'.$validated['sub_store_code'];

        $store = PortOneStore::create($validated);

        return response()->json(['data' => $store->load(['site', 'parent'])], 201);
    }

    private function updateMainStore(Request $request, PortOneStore $portoneStore): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'store_id' => 'sometimes|string|max:255|unique:portone_stores,store_id,'.$portoneStore->id,
            'channel_key' => 'nullable|string|max:500',
            'identity_channel_key' => 'nullable|string|max:500',
            'identity_api_secret' => 'nullable|string|max:500',
            'rest_api_key' => 'nullable|string|max:500',
            'rest_api_secret' => 'nullable|string|max:500',
            'api_base' => 'nullable|url|max:500',
            'environment' => 'nullable|string|in:test,live',
            'site_id' => 'nullable|exists:sites,id',
            'is_default' => 'nullable|boolean',
            'notes' => 'nullable|string',
        ]);

        foreach (['channel_key', 'identity_channel_key', 'identity_api_secret', 'rest_api_key', 'rest_api_secret'] as $secretField) {
            if (array_key_exists($secretField, $validated) && in_array($validated[$secretField], ['', '********'], true)) {
                unset($validated[$secretField]);
            }
        }

        $store = DB::transaction(function () use ($validated, $portoneStore) {
            if (! empty($validated['is_default'])) {
                PortOneStore::query()->where('id', '!=', $portoneStore->id)->update(['is_default' => false]);
            }

            $portoneStore->update($validated);

            return $portoneStore->fresh(['site', 'children']);
        });

        return response()->json(['data' => $store]);
    }

    private function updateSubStore(Request $request, PortOneStore $portoneStore): JsonResponse
    {
        $validated = $request->validate([
            'parent_id' => 'sometimes|exists:portone_stores,id',
            'sub_store_code' => [
                'sometimes',
                'string',
                'max:255',
                Rule::unique('portone_stores', 'sub_store_code')
                    ->where(fn ($q) => $q->where('parent_id', $request->input('parent_id', $portoneStore->parent_id)))
                    ->ignore($portoneStore->id),
            ],
            'name' => 'sometimes|string|max:255',
            'payment_channels' => 'nullable|array',
            'payment_channels.*.name' => 'required|string|max:255',
            'payment_channels.*.code' => 'required|string|max:255',
            'payment_channels.*.channel_key' => 'nullable|string|max:500',
            'site_id' => 'nullable|exists:sites,id',
            'notes' => 'nullable|string',
        ]);

        if (array_key_exists('payment_channels', $validated)) {
            $validated['payment_channels'] = PortOnePaymentChannelNormalizer::normalize(
                $validated['payment_channels'],
                $portoneStore->resolvedPaymentChannels()
            );
        }

        if (isset($validated['parent_id'])) {
            $parent = PortOneStore::query()->whereNull('parent_id')->find($validated['parent_id']);
            if (! $parent) {
                throw ValidationException::withMessages([
                    'parent_id' => ['하위상점은 대표상점에만 연결할 수 있습니다.'],
                ]);
            }
        }

        $portoneStore->update($validated);

        return response()->json(['data' => $portoneStore->fresh(['site', 'parent'])]);
    }
}
