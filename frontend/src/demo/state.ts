import type {
  ActiveHold,
  Booking,
  BookingHistoryEntry,
  Branch,
  Customer,
  Organization,
  ScheduleException,
  Service,
  Staff,
  User,
  WeeklySchedule,
} from '@/api/types';

export type DemoBooking = Omit<Booking, 'branch' | 'service' | 'staff' | 'customer'> & {
  createdAt: string;
  history: BookingHistoryEntry[];
};

export type DemoHold = ActiveHold & { token: string };

export type DemoService = Service & { bufferAfterMinutes: number; branchIds: string[] };

export interface DemoState {
  organization: Organization;
  user: User;
  branches: Branch[];
  services: DemoService[];
  staff: Staff[];
  customers: Customer[];
  schedules: WeeklySchedule[];
  exceptions: ScheduleException[];
  bookings: DemoBooking[];
  holds: DemoHold[];
}
