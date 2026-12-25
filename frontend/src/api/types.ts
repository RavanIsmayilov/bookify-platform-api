export type BookingStatus =
  'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export type Role = 'OWNER' | 'ADMIN' | 'MANAGER' | 'STAFF';

export type DayOfWeek =
  'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export type ExceptionType =
  | 'DAY_OFF'
  | 'CUSTOM_WORKING_INTERVAL'
  | 'BREAK'
  | 'VACATION'
  | 'BRANCH_CLOSURE'
  | 'ORGANIZATION_HOLIDAY';

export interface PageMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface Page<T> {
  data: T[];
  meta: PageMeta;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
}

export interface Organization {
  name: string;
  slug: string;
  timezone: string;
  currency: string;
}

export interface Branch {
  id: string;
  name: string;
  address: string | null;
  timezone: string;
}

export interface Service {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: string;
  currency: string;
  color: string | null;
}

export interface Staff {
  id: string;
  displayName: string;
  description: string | null;
  isBookable: boolean;
  branchAssignments: { branchId: string }[];
  serviceAssignments: { serviceId: string }[];
}

export type PublicStaff = Pick<Staff, 'id' | 'displayName' | 'description'>;

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  notes?: string | null;
}

export interface Booking {
  id: string;
  bookingNumber: string;
  branchId: string;
  customerId: string;
  staffId: string;
  serviceId: string;
  startAt: string;
  serviceEndAt: string;
  blockedFrom: string;
  blockedUntil: string;
  status: BookingStatus;
  source: 'ADMIN' | 'CUSTOMER' | 'API';
  customerNotes: string | null;
  price: string;
  currency: string;
  cancellationReason: string | null;
  version: number;
  branch: { name: string; timezone: string };
  service: { name: string };
  staff: { displayName: string };
  customer: { firstName: string; lastName: string; email: string | null; phone: string | null };
}

export interface BookingHistoryEntry {
  id: string;
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  reason: string | null;
  createdAt: string;
}

export interface BookingDetail extends Booking {
  history: BookingHistoryEntry[];
}

export interface CustomerBooking {
  id: string;
  bookingNumber: string;
  startAt: string;
  serviceEndAt: string;
  status: BookingStatus;
  price: string;
  currency: string;
  service: { name: string };
  staff: { displayName: string };
}

export interface WeeklySchedule {
  id: string;
  staffId: string;
  branchId: string;
  dayOfWeek: DayOfWeek;
  startLocalTime: string;
  endLocalTime: string;
  effectiveFrom: string;
  effectiveUntil: string | null;
}

export interface ScheduleException {
  id: string;
  staffId: string | null;
  branchId: string | null;
  type: ExceptionType;
  startAt: string;
  endAt: string;
  reason: string | null;
}

export interface ActiveHold {
  id: string;
  staffId: string;
  branchId: string;
  serviceId: string;
  startAt: string;
  blockedUntil: string;
  expiresAt: string;
}

export interface Slot {
  staffId: string;
  staffDisplayName: string;
  startAt: string;
  endAt: string;
}

export interface SlotDay {
  date: string;
  slots: Slot[];
}

export interface HoldReceipt {
  token: string;
  expiresAt: string;
  startAt: string;
}

export interface BookingReceipt {
  bookingNumber: string;
  startAt: string;
  serviceEndAt: string;
  status: BookingStatus;
  price: string;
  currency: string;
}
