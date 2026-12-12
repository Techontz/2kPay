<?php

namespace App\Http\Controllers\V1;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\Project;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

abstract class ApiController extends Controller
{
    protected function project(Request $r): Project
    {
        return $r->attributes->get('project');
    }

    protected function env(Request $r): string
    {
        return $r->attributes->get('environment');
    }

    /** Tenant isolation: every lookup is scoped to the key's project AND environment. */
    protected function scoped(Request $r, string $model): Builder
    {
        return $model::query()->where('project_id', $this->project($r)->id)->where('environment', $this->env($r));
    }

    protected function findScoped(Request $r, string $model, string $id, string $label)
    {
        return $this->scoped($r, $model)->whereKey($id)->first() ?? throw ApiException::notFound($label, $id);
    }

    /** Cursor pagination: ?limit=&starting_after= (ids are time-sortable). */
    protected function paginate(Request $r, Builder $q, callable $present): array
    {
        $limit = max(1, min(100, (int) $r->query('limit', 20)));
        if ($after = $r->query('starting_after')) {
            $q->where('id', '<', $after);
        }
        $rows = $q->orderByDesc('id')->limit($limit + 1)->get();

        return [
            'object' => 'list',
            'data' => $rows->take($limit)->map($present)->values(),
            'has_more' => $rows->count() > $limit,
        ];
    }
}
