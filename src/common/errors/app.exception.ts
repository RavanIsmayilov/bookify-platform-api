import { HttpException, HttpStatus } from '@nestjs/common';

import { ErrorCode } from './error-codes.enum';

export class AppException extends HttpException {
  public readonly errorCode: ErrorCode;

  constructor(
    errorCode: ErrorCode,
    message: string,
    statusCode: HttpStatus = HttpStatus.BAD_REQUEST,
    details?: Record<string, unknown>,
  ) {
    super({ errorCode, message, details }, statusCode);
    this.errorCode = errorCode;
  }
}

export class NotFoundAppException extends AppException {
  constructor(entity: string, id?: string) {
    super(
      ErrorCode.NOT_FOUND,
      id ? `${entity} with id "${id}" was not found` : `${entity} was not found`,
      HttpStatus.NOT_FOUND,
    );
  }
}

export class ForbiddenAppException extends AppException {
  constructor(message = 'You do not have permission to perform this action') {
    super(ErrorCode.FORBIDDEN, message, HttpStatus.FORBIDDEN);
  }
}

export class ConflictAppException extends AppException {
  constructor(message: string, errorCode: ErrorCode = ErrorCode.CONFLICT) {
    super(errorCode, message, HttpStatus.CONFLICT);
  }
}

export class OrganizationInactiveException extends AppException {
  constructor() {
    super(
      ErrorCode.ORGANIZATION_INACTIVE,
      'This organization is inactive and cannot perform this operation',
      HttpStatus.FORBIDDEN,
    );
  }
}

export class BookingConflictException extends AppException {
  constructor(message = 'The requested time slot conflicts with an existing booking') {
    super(ErrorCode.BOOKING_CONFLICT, message, HttpStatus.CONFLICT);
  }
}

export class SlotUnavailableException extends AppException {
  constructor(message = 'The requested slot is no longer available') {
    super(ErrorCode.SLOT_UNAVAILABLE, message, HttpStatus.CONFLICT);
  }
}

export class OptimisticLockException extends AppException {
  constructor(entity: string) {
    super(
      ErrorCode.OPTIMISTIC_LOCK_FAILURE,
      `${entity} was modified concurrently, please retry`,
      HttpStatus.CONFLICT,
    );
  }
}
