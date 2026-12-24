import { Prisma } from '@prisma/client';

export interface CreateIntentInput {
  amount: Prisma.Decimal;
  currency: string;
  bookingId: string;
  idempotencyKey: string;
}

export interface PaymentProviderResult {
  providerReference: string;
  status: 'authorized' | 'failed';
}

export interface RefundResult {
  providerReference: string;
  refundedAmount: Prisma.Decimal;
}

export interface WebhookEnvelope {
  eventId: string;
  type: 'payment.succeeded' | 'payment.failed' | 'payment.refunded';
  providerReference: string;
  payload: Record<string, unknown>;
  signature: string;
}

/**
 * Provider-agnostic payment port. Application code depends only on this
 * interface, never on a concrete provider — swapping the fake provider for a
 * real one (Stripe, Adyen...) requires no changes outside infrastructure.
 */
export interface PaymentProviderPort {
  createIntent(input: CreateIntentInput): Promise<PaymentProviderResult>;
  simulateSuccess(providerReference: string): Promise<WebhookEnvelope>;
  simulateFailure(providerReference: string): Promise<WebhookEnvelope>;
  refund(
    providerReference: string,
    amount: Prisma.Decimal,
    currency: string,
  ): Promise<RefundResult>;
  verifyWebhookSignature(rawPayload: string, signature: string): boolean;
}

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');
