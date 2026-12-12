<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SupportKnowledge extends Model
{
    protected $table = 'support_knowledge';

    protected $fillable = ['title', 'content', 'audience', 'is_active', 'sort'];

    protected $casts = ['is_active' => 'boolean', 'sort' => 'integer'];

    public function present(): array
    {
        return ['id' => $this->id, 'title' => $this->title, 'content' => $this->content, 'audience' => $this->audience,
            'is_active' => $this->is_active, 'sort' => $this->sort, 'updated_at' => $this->updated_at?->toIso8601String()];
    }
}
