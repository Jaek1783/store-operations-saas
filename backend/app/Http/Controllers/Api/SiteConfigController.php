<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PortOneStore;
use App\Models\Site;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SiteConfigController extends Controller
{
    public function portone(Request $request): JsonResponse
    {
        /** @var Site $site */
        $site = $request->attributes->get('site');

        $store = PortOneStore::query()
            ->with('parent')
            ->where('site_id', $site->id)
            ->orderByDesc('is_default')
            ->first()
            ?? PortOneStore::query()
                ->with('parent')
                ->where('is_default', true)
                ->first();

        if (! $store) {
            return response()->json(['message' => '연결된 PortOne 상점이 없습니다.'], 404);
        }

        $source = $store->credentialSource();

        if (! filled($source->identity_channel_key) || ! filled($source->effectiveIdentityApiSecret())) {
            return response()->json(['message' => 'PortOne 본인인증 Key가 아직 등록되지 않았습니다.'], 422);
        }

        $data = [
            'store_id' => $store->effectiveStoreId(),
            'channel_key' => $source->channel_key,
            'identity_channel_key' => $source->identity_channel_key,
            'identity_api_secret' => $source->effectiveIdentityApiSecret(),
            'rest_api_secret' => $source->rest_api_secret,
            'rest_api_key' => $source->rest_api_key,
            'api_base' => $source->api_base,
            'environment' => $source->environment,
        ];

        if ($store->is_sub_store) {
            $data['parent_store_id'] = $store->parent?->store_id;
            $data['sub_store_code'] = $store->sub_store_code;
        }

        return response()->json(['data' => $data]);
    }
}
