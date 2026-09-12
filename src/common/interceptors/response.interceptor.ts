import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface SuccessResponseBody<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

interface ShapedPayload<T> {
  data: T;
  meta?: Record<string, unknown>;
}

function isShapedPayload<T>(payload: unknown): payload is ShapedPayload<T> {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'data' in payload &&
    ('meta' in payload || Object.keys(payload as object).length === 1)
  );
}

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, SuccessResponseBody<T>> {
  intercept(
    _context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<SuccessResponseBody<T>> {
    return next.handle().pipe(
      map((payload) => {
        if (isShapedPayload<T>(payload)) {
          return { success: true, data: payload.data, meta: payload.meta };
        }
        return { success: true, data: payload };
      }),
    );
  }
}
