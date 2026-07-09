<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Site extends Model
{
    protected $fillable = [
        'name',
        'url',
        'stack',
        'agent_url',
        'api_token',
        'site_config_token',
        'is_active',
        'status',
        'last_checked_at',
    ];

    protected $casts = [
        'api_token' => 'encrypted',
        'site_config_token' => 'encrypted',
        'is_active' => 'boolean',
        'last_checked_at' => 'datetime',
    ];

    protected $hidden = [
        'api_token',
        'site_config_token',
    ];

    protected $appends = [
        'has_api_token',
        'has_site_config_token',
    ];

    public function getHasApiTokenAttribute(): bool
    {
        return filled($this->api_token);
    }

    public function getHasSiteConfigTokenAttribute(): bool
    {
        return filled($this->site_config_token);
    }

    public function metrics(): HasMany
    {
        return $this->hasMany(SiteMetric::class);
    }

    public function latestMetric(): HasOne
    {
        return $this->hasOne(SiteMetric::class)->latestOfMany('checked_at');
    }

    public function portoneStores(): HasMany
    {
        return $this->hasMany(PortOneStore::class);
    }
}
