<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class PricingRule extends Model
{
    protected $table = 'pricing_rules';
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'percent_bps' => 'integer',
            'fixed_amount' => 'integer',
            'effective_from' => 'datetime',
        ];
    }

}
