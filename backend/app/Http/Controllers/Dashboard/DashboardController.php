<?php

namespace App\Http\Controllers\Dashboard;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\Project;
use Illuminate\Http\Request;

abstract class DashboardController extends Controller
{
    /** Roles allowed to change credentials, webhooks and payment configuration. */
    protected const MANAGE = ['owner', 'admin', 'developer'];

    protected function project(Request $r, string $id, array $roles = ['owner', 'admin', 'developer', 'finance', 'viewer']): Project
    {
        $project = Project::find($id) ?? throw ApiException::notFound('project', $id);
        $role = $r->user()->organizations()->where('organizations.id', $project->organization_id)->first()?->pivot->role;
        if (! $role) {
            throw ApiException::notFound('project', $id);           // do not reveal other tenants' projects
        }
        if (! in_array($role, $roles, true)) {
            throw ApiException::forbidden('insufficient_role', "Your role ({$role}) cannot perform this action.");
        }

        return $project;
    }

    protected function organization(Request $r, string $id): Organization
    {
        return $r->user()->organizations()->where('organizations.id', $id)->first()
            ?? throw ApiException::notFound('organization', $id);
    }

    protected function env(Request $r): string
    {
        $env = $r->query('environment', $r->input('environment', 'test'));

        return in_array($env, ['test', 'live'], true) ? $env : throw ApiException::invalid('environment_invalid', 'environment must be test or live.', 'environment');
    }
}
