<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteSetting extends Model
{
    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['key', 'value'];

    protected $casts = ['value' => 'array'];

    /** Defaults used until staff change them in the admin panel. */
    public const DEFAULTS = [
        // Homepage stats start from these numbers; real sign-ups and payments are added on top.
        'stats_base_businesses' => 1000,
        'stats_base_payments' => 10000,
        // AI support assistant
        'assistant_enabled' => true,
        'assistant_instructions' => '',          // extra guidance from staff (tone, policies), added to the assistant's rules
        'support_email' => '',                   // shown for "talk to a person"; empty hides it
        'support_whatsapp' => '',                // international format, e.g. +2557XXXXXXXX; empty hides it
    ];

    public static function get(string $key): mixed
    {
        $row = static::find($key);

        return $row ? ($row->value['v'] ?? null) : (self::DEFAULTS[$key] ?? null);
    }

    public static function put(string $key, mixed $value): void
    {
        static::updateOrCreate(['key' => $key], ['value' => ['v' => $value]]);
    }

    public static function all_(): array
    {
        return collect(self::DEFAULTS)->mapWithKeys(fn ($d, $k) => [$k => static::get($k)])->all();
    }
}
