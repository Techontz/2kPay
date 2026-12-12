<?php

namespace App\Support;

/**
 * Header: 2K-Signature: t=<unix>,v1=<hex hmac_sha256(secret, "<t>.<raw body>")>
 * Receivers must verify against the RAW body and reject timestamps older than the tolerance.
 */
final class WebhookSignature
{
    public static function header(string $secret, string $body, ?int $timestamp = null): string
    {
        $t = $timestamp ?? time();

        return "t={$t},v1=".hash_hmac('sha256', "{$t}.{$body}", $secret);
    }

    public static function verify(string $secret, string $body, string $header, int $tolerance = 300, ?int $now = null): bool
    {
        $parts = [];
        foreach (explode(',', $header) as $kv) {
            [$k, $v] = array_pad(explode('=', trim($kv), 2), 2, null);
            $parts[$k][] = $v;
        }
        $t = (int) ($parts['t'][0] ?? 0);
        if ($t === 0 || abs(($now ?? time()) - $t) > $tolerance) {
            return false;
        }
        $expected = hash_hmac('sha256', "{$t}.{$body}", $secret);
        foreach ($parts['v1'] ?? [] as $sig) {
            if (is_string($sig) && hash_equals($expected, $sig)) {
                return true;
            }
        }

        return false;
    }
}
