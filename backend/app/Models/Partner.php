<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Partner extends Model
{
    protected $fillable = ['name', 'url', 'logo_path', 'sort', 'is_active'];

    protected $casts = ['is_active' => 'boolean', 'sort' => 'integer'];

    public function logoUrl(): ?string
    {
        return $this->logo_path ? Storage::disk('public')->url($this->logo_path) : null;
    }

    public function present(): array
    {
        return [
            'id' => $this->id, 'name' => $this->name, 'url' => $this->url, 'logo_url' => $this->logoUrl(),
            'sort' => $this->sort, 'is_active' => $this->is_active,
        ];
    }
}
