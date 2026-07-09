<?php

namespace App\Support;

class PortOnePaymentChannelNormalizer
{
    /**
     * @param  array<int, array<string, mixed>>|null  $incoming
     * @param  array<int, array<string, mixed>>  $existing
     * @return array<int, array{name: string, code: string, channel_key: string}>
     */
    public static function normalize(?array $incoming, array $existing = []): array
    {
        if ($incoming === null) {
            return [];
        }

        return collect($incoming)
            ->values()
            ->map(function (array $item, int $index) use ($existing) {
                $channelKey = trim((string) ($item['channel_key'] ?? ''));

                if (in_array($channelKey, ['', '********'], true)) {
                    $channelKey = trim((string) ($existing[$index]['channel_key'] ?? ''));
                }

                return [
                    'name' => trim((string) ($item['name'] ?? '')),
                    'code' => trim((string) ($item['code'] ?? '')),
                    'channel_key' => $channelKey,
                ];
            })
            ->filter(fn (array $channel) => $channel['name'] !== ''
                || $channel['code'] !== ''
                || $channel['channel_key'] !== '')
            ->values()
            ->all();
    }

    /**
     * @param  array<int, array<string, mixed>>  $channels
     * @return array<int, array{name: string, code: string, has_channel_key: bool}>
     */
    public static function toPublicList(array $channels): array
    {
        return collect($channels)
            ->map(fn (array $channel) => [
                'name' => (string) ($channel['name'] ?? ''),
                'code' => (string) ($channel['code'] ?? ''),
                'has_channel_key' => filled($channel['channel_key'] ?? null),
            ])
            ->values()
            ->all();
    }
}
