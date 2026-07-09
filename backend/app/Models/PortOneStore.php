<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PortOneStore extends Model
{
    protected $table = 'portone_stores';

    protected $fillable = [
        'name',
        'store_id',
        'sub_store_code',
        'parent_id',
        'channel_key',
        'payment_channels',
        'identity_channel_key',
        'identity_api_secret',
        'rest_api_key',
        'rest_api_secret',
        'api_base',
        'environment',
        'site_id',
        'is_default',
        'notes',
    ];

    protected $casts = [
        'channel_key' => 'encrypted',
        'payment_channels' => 'encrypted:array',
        'identity_channel_key' => 'encrypted',
        'identity_api_secret' => 'encrypted',
        'rest_api_key' => 'encrypted',
        'rest_api_secret' => 'encrypted',
        'is_default' => 'boolean',
    ];

    protected $hidden = [
        'channel_key',
        'payment_channels',
        'identity_channel_key',
        'identity_api_secret',
        'rest_api_key',
        'rest_api_secret',
    ];

    protected $appends = [
        'has_channel_key',
        'has_payment_channel_key',
        'payment_channels_list',
        'payment_channels_count',
        'has_identity_channel_key',
        'has_identity_api_secret',
        'has_rest_api_key',
        'has_rest_api_secret',
        'keys_complete',
        'identity_keys_complete',
        'is_main_store',
        'is_sub_store',
    ];

    public function site(): BelongsTo
    {
        return $this->belongsTo(Site::class);
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    public function getIsMainStoreAttribute(): bool
    {
        return $this->parent_id === null;
    }

    public function getIsSubStoreAttribute(): bool
    {
        return $this->parent_id !== null;
    }

    public function credentialSource(): self
    {
        return $this->is_sub_store ? ($this->parent ?? $this) : $this;
    }

    public function getHasChannelKeyAttribute(): bool
    {
        return filled($this->channel_key);
    }

    public function getHasPaymentChannelKeyAttribute(): bool
    {
        if (! $this->is_sub_store) {
            return false;
        }

        return collect($this->resolvedPaymentChannels())
            ->contains(fn (array $channel) => filled($channel['channel_key'] ?? null));
    }

    public function getPaymentChannelsListAttribute(): array
    {
        return \App\Support\PortOnePaymentChannelNormalizer::toPublicList(
            $this->resolvedPaymentChannels()
        );
    }

    public function getPaymentChannelsCountAttribute(): int
    {
        return count($this->payment_channels_list);
    }

    /**
     * @return array<int, array{name: string, code: string, channel_key: string}>
     */
    public function resolvedPaymentChannels(): array
    {
        $channels = is_array($this->payment_channels) ? $this->payment_channels : [];

        if ($channels !== []) {
            return $channels;
        }

        if ($this->is_sub_store && filled($this->channel_key)) {
            return [[
                'name' => '기본',
                'code' => '',
                'channel_key' => $this->channel_key,
            ]];
        }

        return [];
    }

    public function getHasIdentityChannelKeyAttribute(): bool
    {
        return filled($this->credentialSource()->identity_channel_key);
    }

    public function getHasIdentityApiSecretAttribute(): bool
    {
        return filled($this->credentialSource()->identity_api_secret);
    }

    public function getHasRestApiKeyAttribute(): bool
    {
        return filled($this->credentialSource()->rest_api_key);
    }

    public function getHasRestApiSecretAttribute(): bool
    {
        return filled($this->credentialSource()->rest_api_secret);
    }

    public function getKeysCompleteAttribute(): bool
    {
        return $this->has_channel_key && $this->has_rest_api_key && $this->has_rest_api_secret;
    }

    public function getIdentityKeysCompleteAttribute(): bool
    {
        return $this->has_identity_channel_key && filled($this->effectiveIdentityApiSecret());
    }

    public function effectiveIdentityApiSecret(): ?string
    {
        $source = $this->credentialSource();
        $secret = $source->identity_api_secret ?: $source->rest_api_secret;

        return filled($secret) ? $secret : null;
    }

    public function effectiveStoreId(): ?string
    {
        if ($this->is_sub_store) {
            return $this->sub_store_code;
        }

        return $this->store_id;
    }
}
