<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class Provider extends Model
{
    protected $table = 'providers';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';
    protected $primaryKey = 'key';

    protected function casts(): array
    {
        return [
            'currencies' => 'array',
            'sandbox_available' => 'boolean',
            'live_enabled' => 'boolean',
            'supports_refunds' => 'boolean',
            'supports_payouts' => 'boolean',
            'min_amount' => 'integer',
            'max_amount' => 'integer',
        ];
    }

}
