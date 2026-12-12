<?php

namespace Tests\Unit;

use App\Domain\Payments\PaymentStatus as S;
use App\Support\TanzaniaPhone;
use PHPUnit\Framework\TestCase;

class DomainTest extends TestCase
{
    public function test_state_machine_guards(): void
    {
        $this->assertTrue(S::RequiresPaymentMethod->canTransitionTo(S::Processing));
        $this->assertFalse(S::RequiresPaymentMethod->canTransitionTo(S::Succeeded));      // never skip the provider
        $this->assertFalse(S::Failed->canTransitionTo(S::Succeeded));
        $this->assertFalse(S::Refunded->canTransitionTo(S::Succeeded));
        $this->assertFalse(S::UnknownOutcome->canTransitionTo(S::Processing));
        $this->assertTrue(S::UnknownOutcome->canTransitionTo(S::Succeeded));              // late success honoured
        $this->assertTrue(S::Processing->hasOpenAttempt());
        $this->assertTrue(S::Expired->isTerminal());
    }

    public function test_phone_normalisation(): void
    {
        $this->assertSame('+255754123456', TanzaniaPhone::normalize('0754 123 456'));
        $this->assertSame('+255754123456', TanzaniaPhone::normalize('+255-754-123-456'));
        $this->assertSame('+255654123456', TanzaniaPhone::normalize('255654123456'));
        $this->assertNull(TanzaniaPhone::normalize('0222123456'));    // landline
        $this->assertNull(TanzaniaPhone::normalize('12345'));
        $this->assertSame('airtel_money_tz', TanzaniaPhone::suggestOperator('+255784000000'));
        $this->assertNull(TanzaniaPhone::suggestOperator('+255799000000'));
    }
}
