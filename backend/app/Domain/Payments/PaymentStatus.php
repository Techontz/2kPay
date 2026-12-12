<?php

namespace App\Domain\Payments;

/**
 * Payment intent state machine (PDF §18).
 * A frontend redirect or client response can never move an intent to succeeded;
 * only a verified provider outcome (callback, status query or sandbox simulator) can.
 */
enum PaymentStatus: string
{
    case RequiresPaymentMethod = 'requires_payment_method';
    case RequiresCustomerAction = 'requires_customer_action';
    case Processing = 'processing';
    case Authorized = 'authorized';
    case Succeeded = 'succeeded';
    case Failed = 'failed';
    case Canceled = 'canceled';
    case Expired = 'expired';
    case PartiallyRefunded = 'partially_refunded';
    case Refunded = 'refunded';
    case Disputed = 'disputed';
    case Reversed = 'reversed';
    case UnknownOutcome = 'unknown_outcome';
    case ReconciliationRequired = 'reconciliation_required';

    /** @return list<self> */
    public function allowedNext(): array
    {
        return match ($this) {
            self::RequiresPaymentMethod => [self::RequiresCustomerAction, self::Processing, self::Canceled, self::Expired, self::Failed],
            self::RequiresCustomerAction => [self::Processing, self::Authorized, self::Succeeded, self::RequiresPaymentMethod, self::UnknownOutcome],
            self::Processing => [self::RequiresCustomerAction, self::Authorized, self::Succeeded, self::RequiresPaymentMethod, self::UnknownOutcome],
            self::Authorized => [self::Succeeded, self::Canceled, self::UnknownOutcome],
            self::UnknownOutcome => [self::Succeeded, self::RequiresPaymentMethod, self::ReconciliationRequired],
            self::ReconciliationRequired => [self::Succeeded, self::Failed],
            self::Succeeded => [self::PartiallyRefunded, self::Refunded, self::Disputed, self::Reversed],
            self::PartiallyRefunded => [self::PartiallyRefunded, self::Refunded, self::Disputed],
            self::Disputed => [self::Succeeded, self::Reversed],
            self::Failed, self::Canceled, self::Expired, self::Refunded, self::Reversed => [],
        };
    }

    public function canTransitionTo(self $next): bool
    {
        return in_array($next, $this->allowedNext(), true);
    }

    /** States in which a provider may still complete the payment: never start another collection. */
    public function hasOpenAttempt(): bool
    {
        return in_array($this, [self::RequiresCustomerAction, self::Processing, self::UnknownOutcome, self::Authorized], true);
    }

    public function isTerminal(): bool
    {
        return $this->allowedNext() === [];
    }
}
