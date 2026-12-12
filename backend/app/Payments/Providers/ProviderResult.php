<?php

namespace App\Payments\Providers;

/** Normalised provider response. status: pending | succeeded | failed | unknown */
final class ProviderResult
{
    public function __construct(
        public readonly string $status,
        public readonly ?string $providerReference = null,
        public readonly ?string $failureCode = null,
        public readonly ?string $failureMessage = null,
        public readonly ?array $nextAction = null,
        public readonly array $raw = [],
    ) {}

    public static function pending(string $ref, ?array $nextAction = null, array $raw = []): self
    {
        return new self('pending', $ref, nextAction: $nextAction, raw: $raw);
    }

    public static function succeeded(string $ref, array $raw = []): self
    {
        return new self('succeeded', $ref, raw: $raw);
    }

    public static function failed(?string $ref, string $code, string $message, array $raw = []): self
    {
        return new self('failed', $ref, $code, $message, raw: $raw);
    }

    /** Timeout / ambiguous response. NEVER treated as failure (PDF §45). */
    public static function unknown(?string $ref, array $raw = []): self
    {
        return new self('unknown', $ref, 'provider_timeout', 'The provider did not return a definitive result.', raw: $raw);
    }
}
