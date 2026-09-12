import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

import { IDEMPOTENCY_KEY_HEADER } from '../constants';

export const IdempotencyKey = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | undefined => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const value = request.headers[IDEMPOTENCY_KEY_HEADER];
    return typeof value === 'string' ? value : undefined;
  },
);
