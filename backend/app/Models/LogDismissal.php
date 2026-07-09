<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LogDismissal extends Model
{
    protected $fillable = [
        'site_id',
        'section',
        'fingerprint',
    ];

    public function site(): BelongsTo
    {
        return $this->belongsTo(Site::class);
    }
}
