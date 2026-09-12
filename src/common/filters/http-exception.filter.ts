import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';

import { ErrorCode } from '../errors/error-codes.enum';
import { REQUEST_ID_HEADER } from '../constants';

interface ErrorResponseBody {
  success: false;
  error: {
    statusCode: number;
    code: ErrorCode;
    message: string;
    details?: unknown;
    requestId: string;
    timestamp: string;
    path: string;
  };
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = (request.headers[REQUEST_ID_HEADER] as string) ?? 'unknown';

    const { statusCode, code, message, details } = this.resolveException(exception);

    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `Unhandled exception on ${request.method} ${request.url}: ${message}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    const body: ErrorResponseBody = {
      success: false,
      error: {
        statusCode,
        code,
        message,
        details,
        requestId,
        timestamp: new Date().toISOString(),
        path: request.url,
      },
    };

    response.status(statusCode).json(body);
  }

  private resolveException(exception: unknown): {
    statusCode: number;
    code: ErrorCode;
    message: string;
    details?: unknown;
  } {
    if (exception instanceof HttpException) {
      const response = exception.getResponse();
      const statusCode = exception.getStatus();

      if (typeof response === 'object' && response !== null) {
        const body = response as Record<string, unknown>;
        const errorCode = (body.errorCode as ErrorCode) ?? this.mapStatusToCode(statusCode);
        const message = this.extractMessage(body);
        return { statusCode, code: errorCode, message, details: body.details ?? body.message };
      }

      return {
        statusCode,
        code: this.mapStatusToCode(statusCode),
        message: String(response),
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return this.mapPrismaError(exception);
    }

    if (exception instanceof Prisma.PrismaClientValidationError) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        code: ErrorCode.VALIDATION_FAILED,
        message: 'Invalid data provided to the database layer',
      };
    }

    if (
      exception instanceof Prisma.PrismaClientUnknownRequestError &&
      /exclusion constraint|conflict/i.test(exception.message)
    ) {
      return {
        statusCode: HttpStatus.CONFLICT,
        code: ErrorCode.BOOKING_CONFLICT,
        message: 'This time slot conflicts with an existing booking or hold',
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ErrorCode.INTERNAL_ERROR,
      message: 'An unexpected error occurred',
    };
  }

  private extractMessage(body: Record<string, unknown>): string {
    if (Array.isArray(body.message)) {
      return body.message.join(', ');
    }
    if (typeof body.message === 'string') {
      return body.message;
    }
    return 'Request failed';
  }

  private mapStatusToCode(statusCode: number): ErrorCode {
    switch (statusCode) {
      case HttpStatus.UNAUTHORIZED:
        return ErrorCode.UNAUTHORIZED;
      case HttpStatus.FORBIDDEN:
        return ErrorCode.FORBIDDEN;
      case HttpStatus.NOT_FOUND:
        return ErrorCode.NOT_FOUND;
      case HttpStatus.CONFLICT:
        return ErrorCode.CONFLICT;
      case HttpStatus.TOO_MANY_REQUESTS:
        return ErrorCode.RATE_LIMITED;
      case HttpStatus.BAD_REQUEST:
        return ErrorCode.VALIDATION_FAILED;
      default:
        return ErrorCode.INTERNAL_ERROR;
    }
  }

  private mapPrismaError(exception: Prisma.PrismaClientKnownRequestError): {
    statusCode: number;
    code: ErrorCode;
    message: string;
    details?: unknown;
  } {
    switch (exception.code) {
      case 'P2002':
        return {
          statusCode: HttpStatus.CONFLICT,
          code: ErrorCode.DUPLICATE_RESOURCE,
          message: `A record with this ${(exception.meta?.target as string[])?.join(', ') ?? 'value'} already exists`,
        };
      case 'P2025':
        return {
          statusCode: HttpStatus.NOT_FOUND,
          code: ErrorCode.NOT_FOUND,
          message: 'The requested resource was not found',
        };
      case 'P2034':
        return {
          statusCode: HttpStatus.CONFLICT,
          code: ErrorCode.OPTIMISTIC_LOCK_FAILURE,
          message: 'The operation could not complete due to a concurrent write, please retry',
        };
      case 'P2003':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          code: ErrorCode.VALIDATION_FAILED,
          message: 'A related resource referenced in this request does not exist',
        };
      case '23P01':
        return {
          statusCode: HttpStatus.CONFLICT,
          code: ErrorCode.BOOKING_CONFLICT,
          message: 'This time slot conflicts with an existing booking',
        };
      default:
        return {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          code: ErrorCode.INTERNAL_ERROR,
          message: 'A database error occurred',
        };
    }
  }
}
