<?php

namespace App\Support;

use Illuminate\Support\Str;

/** Prefixed, sortable public identifiers, e.g. pi_01jf3k2... */
final class Id
{
    public static function make(string $prefix): string
    {
        return $prefix.'_'.strtolower((string) Str::ulid());
    }

    public static function secret(int $bytes = 24): string
    {
        return rtrim(strtr(base64_encode(random_bytes($bytes)), '+/', 'Az'), '=');
    }
}
