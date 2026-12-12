<?php

namespace App\Support;

/**
 * Tanzanian MSISDN normalisation and operator *suggestion*.
 * Number portability means the prefix is a hint, never proof of the operator (PDF §16).
 */
final class TanzaniaPhone
{
    private const PREFIX_HINTS = [
        '74' => 'mpesa_tz', '75' => 'mpesa_tz', '76' => 'mpesa_tz',
        '65' => 'mixx_by_yas', '67' => 'mixx_by_yas', '71' => 'mixx_by_yas', '77' => 'mixx_by_yas',
        '68' => 'airtel_money_tz', '69' => 'airtel_money_tz', '78' => 'airtel_money_tz',
        '61' => 'halopesa', '62' => 'halopesa',
        '73' => 'tpesa',
    ];

    /** Returns E.164 (+2557XXXXXXXX) or null if not a valid TZ mobile number. */
    public static function normalize(?string $input): ?string
    {
        if ($input === null) {
            return null;
        }
        $digits = preg_replace('/\D+/', '', $input);
        if (str_starts_with($digits, '255')) {
            $digits = substr($digits, 3);
        } elseif (str_starts_with($digits, '0')) {
            $digits = substr($digits, 1);
        }

        return preg_match('/^[67]\d{8}$/', $digits) ? '+255'.$digits : null;
    }

    public static function suggestOperator(string $e164): ?string
    {
        return self::PREFIX_HINTS[substr($e164, 4, 2)] ?? null;
    }
}
