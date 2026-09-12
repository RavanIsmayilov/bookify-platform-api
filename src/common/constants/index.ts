export const QUEUE_NAMES = {
  HOLD_EXPIRY: 'hold-expiry',
  NOTIFICATIONS: 'notifications',
  REMINDERS: 'reminders',
} as const;

export const JOB_NAMES = {
  EXPIRE_HOLD: 'expire-hold',
  SEND_NOTIFICATION: 'send-notification',
  SEND_REMINDER: 'send-reminder',
} as const;

export const CACHE_PREFIX = {
  AVAILABILITY: 'availability',
  HOLD_TOKEN: 'hold-token',
} as const;

export const IDEMPOTENCY_SCOPE = {
  BOOKING_CREATE: 'booking-create',
  HOLD_CREATE: 'hold-create',
  HOLD_CONVERT: 'hold-convert',
  PAYMENT_INTENT: 'payment-intent',
  PAYMENT_REFUND: 'payment-refund',
  WEBHOOK: 'webhook',
} as const;

export const REQUEST_ID_HEADER = 'x-request-id';
export const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const AUDIT_ACTIONS = {
  ORGANIZATION_UPDATED: 'organization.updated',
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',
  USER_ROLE_CHANGED: 'user.role_changed',
  USER_DEACTIVATED: 'user.deactivated',
  BRANCH_CREATED: 'branch.created',
  BRANCH_UPDATED: 'branch.updated',
  BRANCH_DEACTIVATED: 'branch.deactivated',
  SERVICE_CREATED: 'service.created',
  SERVICE_UPDATED: 'service.updated',
  SERVICE_DEACTIVATED: 'service.deactivated',
  STAFF_CREATED: 'staff.created',
  STAFF_UPDATED: 'staff.updated',
  STAFF_ASSIGNMENT_CHANGED: 'staff.assignment_changed',
  SCHEDULE_CREATED: 'schedule.created',
  SCHEDULE_UPDATED: 'schedule.updated',
  SCHEDULE_DELETED: 'schedule.deleted',
  SCHEDULE_EXCEPTION_CREATED: 'schedule_exception.created',
  SCHEDULE_EXCEPTION_DELETED: 'schedule_exception.deleted',
  CUSTOMER_CREATED: 'customer.created',
  CUSTOMER_UPDATED: 'customer.updated',
  HOLD_CREATED: 'hold.created',
  HOLD_CONVERTED: 'hold.converted',
  HOLD_RELEASED: 'hold.released',
  BOOKING_CREATED: 'booking.created',
  BOOKING_CONFIRMED: 'booking.confirmed',
  BOOKING_CHECKED_IN: 'booking.checked_in',
  BOOKING_STARTED: 'booking.started',
  BOOKING_COMPLETED: 'booking.completed',
  BOOKING_CANCELLED: 'booking.cancelled',
  BOOKING_NO_SHOW: 'booking.no_show',
  BOOKING_RESCHEDULED: 'booking.rescheduled',
  PAYMENT_INTENT_CREATED: 'payment.intent_created',
  PAYMENT_CAPTURED: 'payment.captured',
  PAYMENT_FAILED: 'payment.failed',
  PAYMENT_REFUNDED: 'payment.refunded',
} as const;
