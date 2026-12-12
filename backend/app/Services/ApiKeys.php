<?php

namespace App\Services;

use App\Models\ApiKey;
use App\Models\Project;
use App\Support\Id;

class ApiKeys
{
    /**
     * Issue a key. The plaintext is returned ONCE and never stored (only its SHA-256).
     *
     * @return array{0: ApiKey, 1: string}
     */
    public function issue(Project $project, string $environment, string $type, ?int $userId = null, ?string $name = null, array $ipAllowlist = []): array
    {
        $prefix = ['secret' => 'sk', 'publishable' => 'pk', 'link' => 'plk'][$type].'_'.$environment.'_';
        $plain = $prefix.Id::secret(30);
        $key = ApiKey::create([
            'project_id' => $project->id,
            'environment' => $environment,
            'type' => $type,
            'name' => $name,
            'prefix' => $prefix,
            'last4' => substr($plain, -4),
            'hash' => hash('sha256', $plain),
            'ip_allowlist' => $ipAllowlist,
            'created_by' => $userId,
        ]);

        return [$key, $plain];
    }

    public function find(string $plain): ?ApiKey
    {
        return ApiKey::with('project')->where('hash', hash('sha256', $plain))->first();
    }

    public static function present(ApiKey $k, ?string $plain = null): array
    {
        return array_filter([
            'id' => $k->id,
            'name' => $k->name,
            'type' => $k->type,
            'environment' => $k->environment,
            'redacted' => $k->prefix.'••••'.$k->last4,
            'secret' => $plain,                                   // only on creation / rotation
            'ip_allowlist' => $k->ip_allowlist,
            'last_used_at' => $k->last_used_at?->toIso8601String(),
            'expires_at' => $k->expires_at?->toIso8601String(),
            'revoked_at' => $k->revoked_at?->toIso8601String(),
            'created_at' => $k->created_at?->toIso8601String(),
        ], fn ($v) => $v !== null);
    }
}
