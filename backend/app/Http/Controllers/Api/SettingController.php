<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\HandlesBrandingUpload;
use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    use HandlesBrandingUpload;

    public function index(): JsonResponse
    {
        return response()->json(['data' => $this->settingsPayload()]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'settings' => 'required|array',
            'settings.*' => 'nullable|string|max:1000',
        ]);

        foreach ($validated['settings'] as $key => $value) {
            if (in_array($key, ['cloudflare_api_token']) && ($value === '' || $value === '********')) {
                continue;
            }
            Setting::updateOrCreate(['key' => $key], ['value' => $value]);
        }

        return response()->json(['data' => $this->settingsPayload()]);
    }

    public function uploadBranding(Request $request): JsonResponse
    {
        $request->validate([
            'logo_image' => 'nullable|image|max:5120',
            'favicon' => 'nullable|file|mimes:ico,png,svg,jpg,jpeg,webp|max:2048',
        ]);

        if ($request->hasFile('logo_image')) {
            $path = $this->replaceBrandingImage(
                Setting::where('key', 'logo_image')->value('value'),
                $request->file('logo_image'),
                'logo'
            );
            Setting::updateOrCreate(['key' => 'logo_image'], ['value' => $path]);
        }

        if ($request->hasFile('favicon')) {
            $path = $this->replaceBrandingImage(
                Setting::where('key', 'favicon')->value('value'),
                $request->file('favicon'),
                'favicon'
            );
            Setting::updateOrCreate(['key' => 'favicon'], ['value' => $path]);
        }

        if (! $request->hasFile('logo_image') && ! $request->hasFile('favicon')) {
            return response()->json(['message' => '업로드할 이미지를 선택해 주세요.'], 422);
        }

        return response()->json(['data' => $this->settingsPayload()]);
    }

    private function settingsPayload(): array
    {
        $settings = Setting::pluck('value', 'key')->all();

        if (isset($settings['cloudflare_api_token']) && $settings['cloudflare_api_token'] !== '') {
            $settings['cloudflare_api_token'] = '********';
        }

        $settings['logo_url'] = Setting::assetUrl($settings['logo_image'] ?? null);
        $settings['favicon_url'] = Setting::assetUrl($settings['favicon'] ?? null);

        return $settings;
    }
}
