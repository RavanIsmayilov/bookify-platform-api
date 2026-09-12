import { DayOfWeek, ScheduleExceptionType } from '@prisma/client';

export interface StaffCandidate {
  staffId: string;
  displayName: string;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
}

export interface WeeklyScheduleWindow {
  staffId: string;
  dayOfWeek: DayOfWeek;
  startLocalTime: string;
  endLocalTime: string;
  effectiveFrom: Date;
  effectiveUntil: Date | null;
}

export interface ExceptionWindow {
  staffId: string | null;
  branchId: string | null;
  type: ScheduleExceptionType;
  startAt: Date;
  endAt: Date;
}

export interface BlockedWindow {
  staffId: string;
  blockedFrom: Date;
  blockedUntil: Date;
}

export interface AvailabilityCalculationInput {
  branchTimezone: string;
  dateFrom: string;
  dateTo: string;
  slotIntervalMinutes: number;
  minBookingNoticeMinutes: number;
  maxAdvanceBookingDays: number;
  now: Date;
  staffCandidates: StaffCandidate[];
  weeklySchedules: WeeklyScheduleWindow[];
  staffExceptions: ExceptionWindow[];
  branchExceptions: ExceptionWindow[];
  blockedWindows: BlockedWindow[];
}

export interface AvailabilitySlot {
  staffId: string;
  staffDisplayName: string;
  startAt: string;
  endAt: string;
}

export interface AvailabilityDateGroup {
  date: string;
  slots: AvailabilitySlot[];
}
