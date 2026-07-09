<?php

namespace App\Http\Controllers\Api\Concerns;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

trait HandlesBrandingUpload
{
    protected function storeBrandingImage(UploadedFile $file, string $prefix): string
    {
        $disk = Storage::disk('public');
        $dir = 'branding';

        if (! $disk->exists($dir)) {
            $disk->makeDirectory($dir);
        }

        $name = $prefix.'_'.time().'_'.uniqid().'.'.$file->getClientOriginalExtension();
        $path = $disk->putFileAs($dir, $file, $name);

        if ($path === false) {
            throw new \RuntimeException('브랜딩 이미지를 저장할 수 없습니다. storage/app/public/branding 디렉터리 권한을 확인해 주세요.');
        }

        return $path;
    }

    protected function replaceBrandingImage(?string $old, UploadedFile $file, string $prefix): string
    {
        $path = $this->storeBrandingImage($file, $prefix);
        $this->deleteBrandingImage($old);

        return $path;
    }

    protected function deleteBrandingImage(?string $path): void
    {
        if (! $path || str_starts_with($path, 'http')) {
            return;
        }

        $key = ltrim($path, '/');
        if (str_starts_with($key, 'branding/') && Storage::disk('public')->exists($key)) {
            Storage::disk('public')->delete($key);
        }
    }
}
