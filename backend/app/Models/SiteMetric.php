<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SiteMetric extends Model
{
    protected $fillable = [
        'site_id',
        'seo',
        'errors',
        'traffic',
        'overall_score',
        'overall_status',
        'checked_at',
    ];

    protected $casts = [
        'seo' => 'array',
        'errors' => 'array',
        'traffic' => 'array',
        'checked_at' => 'datetime',
    ];

    public function site(): BelongsTo
    {
        return $this->belongsTo(Site::class);
    }
}
