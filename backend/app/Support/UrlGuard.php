<?php

namespace App\Support;

use App\Exceptions\ApiException;

/**
 * Blocks webhook destinations that could reach internal infrastructure (SSRF, PDF §11/§32).
 * Checked at registration AND again at delivery time (DNS can change).
 */
final class UrlGuard
{
    public static function assertDeliverable(string $url, string $environment): void
    {
        $parts = parse_url($url);
        $scheme = strtolower($parts['scheme'] ?? '');
        $host = $parts['host'] ?? null;
        $allowPrivate = $environment === 'test' && config('twok.webhooks.allow_private_test_urls');

        if (! $host || ! in_array($scheme, ['https', 'http'], true)) {
            throw ApiException::invalid('url_invalid', 'Webhook URL must be an absolute http(s) URL.', 'url');
        }
        if ($scheme !== 'https' && ! $allowPrivate) {
            throw ApiException::invalid('url_insecure', 'Webhook URL must use https.', 'url');
        }
        if (isset($parts['user']) || isset($parts['pass'])) {
            throw ApiException::invalid('url_invalid', 'Webhook URL must not contain credentials.', 'url');
        }
        if ($allowPrivate) {
            return;
        }

        $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : array_merge(
            gethostbynamel($host) ?: [],
            array_column(@dns_get_record($host, DNS_AAAA) ?: [], 'ipv6'),
        );
        if ($ips === []) {
            throw ApiException::invalid('url_unresolvable', 'Webhook host could not be resolved.', 'url');
        }
        foreach ($ips as $ip) {
            if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                throw ApiException::invalid('url_forbidden', 'Webhook URL resolves to a private or reserved address.', 'url');
            }
        }
    }
}
