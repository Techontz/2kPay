<?php

namespace App\Models;

use App\Support\Id;
use Illuminate\Database\Eloquent\Model;

class Service extends Model
{
    protected $table = 'services';
    protected $guarded = [];

    public $incrementing = false;
    protected $keyType = 'string';
    protected $primaryKey = 'key';

    protected function casts(): array
    {
        return [
            'sandbox_available' => 'boolean',
            'regulatory_requirements' => 'array',
            'provider_dependencies' => 'array',
        ];
    }

}
