<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StorageBucket extends Model
{
    protected $fillable = [
        'site_id', 'name', 'provider', 'bucket_name', 'account_id',
        'endpoint', 'public_url', 'access_key_id', 'secret_access_key', 'notes',
    ];

    protected $casts = [
        'access_key_id' => 'encrypted',
        'secret_access_key' => 'encrypted',
    ];

    protected $hidden = [
        'access_key_id',
        'secret_access_key',
    ];

    public function site(): BelongsTo
    {
        return $this->belongsTo(Site::class);
    }
}
