import { createHmac, randomUUID } from 'crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';

import { AppConfig } from '../../config/configuration';

import {
  CreateIntentInput,
  PaymentProviderPort,
  PaymentProviderResult,
  RefundResult,
  WebhookEnvelope,
} from './payment-provider.interface';

/**
 * Development fake payment provider. Simulates a real gateway's async flow
 * (intent -> authorization -> webhook confirmation -> capture) without any
 * external network calls or credentials. Cards are never touched or stored —
 * only amounts and opaque provider references are held.
 */
@Injectable()
export class FakePaymentProvider implements PaymentProviderPort {
  private readonly webhookSecret: string;

  constructor(private readonly configService: ConfigService<AppConfig, true>) {
    this.webhookSecret = this.configService.get('payments', { infer: true }).webhookSecret;
  }

  async createIntent(_input: CreateIntentInput): Promise<PaymentProviderResult> {
    return Promise.resolve({
      providerReference: `fake_pi_${randomUUID()}`,
      status: 'authorized',
    });
  }

  async simulateSuccess(providerReference: string): Promise<WebhookEnvelope> {
    return Promise.resolve(
      this.buildEnvelope('payment.succeeded', providerReference, { outcome: 'succeeded' }),
    );
  }

  async simulateFailure(providerReference: string): Promise<WebhookEnvelope> {
    return Promise.resolve(
      this.buildEnvelope('payment.failed', providerReference, { outcome: 'failed' }),
    );
  }

  async refund(
    providerReference: string,
    amount: Prisma.Decimal,
    _currency: string,
  ): Promise<RefundResult> {
    return Promise.resolve({
      providerReference: `fake_re_${randomUUID()}`,
      refundedAmount: amount,
    });
  }

  verifyWebhookSignature(rawPayload: string, signature: string): boolean {
    const expected = this.sign(rawPayload);
    return expected === signature;
  }

  private buildEnvelope(
    type: WebhookEnvelope['type'],
    providerReference: string,
    extra: Record<string, unknown>,
  ): WebhookEnvelope {
    const payload = { providerReference, ...extra };
    const rawPayload = JSON.stringify(payload);

    return {
      eventId: `evt_${randomUUID()}`,
      type,
      providerReference,
      payload,
      signature: this.sign(rawPayload),
    };
  }

  private sign(rawPayload: string): string {
    return createHmac('sha256', this.webhookSecret).update(rawPayload).digest('hex');
  }
}
