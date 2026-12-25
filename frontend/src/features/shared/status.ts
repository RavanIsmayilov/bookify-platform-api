import type { BookingAction } from '@/api/bookings';
import type { BookingStatus } from '@/api/types';

export const STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Not confirmed',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Arrived',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Done',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'Didn’t come',
};

export interface ActionChoice {
  action: BookingAction;
  label: string;
}

const NEXT_ACTIONS: Record<BookingStatus, ActionChoice[]> = {
  PENDING: [{ action: 'confirm', label: 'Confirm booking' }],
  CONFIRMED: [
    { action: 'check-in', label: 'Mark as arrived' },
    { action: 'no-show', label: 'Didn’t come' },
  ],
  CHECKED_IN: [
    { action: 'start', label: 'Start appointment' },
    { action: 'no-show', label: 'Didn’t come' },
  ],
  IN_PROGRESS: [{ action: 'complete', label: 'Mark as done' }],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

export const nextActions = (status: BookingStatus) => NEXT_ACTIONS[status];

export const canMove = (status: BookingStatus) => status === 'PENDING' || status === 'CONFIRMED';

export const canCancel = (status: BookingStatus) => canMove(status) || status === 'CHECKED_IN';
