<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * Normalised API error (PDF §6 "unified error codes").
 * Rendered as {"error": {"type", "code", "message", "param", "request_id"}}.
 */
class ApiException extends RuntimeException
{
    public function __construct(
        public readonly string $type,
        public readonly string $errorCode,
        string $message,
        public readonly int $status = 400,
        public readonly ?string $param = null,
    ) {
        parent::__construct($message);
    }

    public static function invalid(string $code, string $message, ?string $param = null): self
    {
        return new self('invalid_request_error', $code, $message, 400, $param);
    }

    public static function notFound(string $object, string $id): self
    {
        return new self('invalid_request_error', 'resource_missing', "No such {$object}: '{$id}'", 404, 'id');
    }

    public static function auth(string $message, string $code = 'invalid_api_key'): self
    {
        return new self('authentication_error', $code, $message, 401);
    }

    public static function forbidden(string $code, string $message): self
    {
        return new self('permission_error', $code, $message, 403);
    }

    public static function state(string $code, string $message): self
    {
        return new self('invalid_request_error', $code, $message, 409);
    }

    public static function provider(string $code, string $message): self
    {
        return new self('provider_error', $code, $message, 502);
    }

    public function toArray(?string $requestId): array
    {
        return ['error' => array_filter([
            'type' => $this->type,
            'code' => $this->errorCode,
            'message' => $this->getMessage(),
            'param' => $this->param,
            'request_id' => $requestId,
        ], fn ($v) => $v !== null)];
    }
}
