import type { DateTime } from 'luxon';
import type {
  Branch,
  Customer,
  DayOfWeek,
  ScheduleException,
  Staff,
  WeeklySchedule,
} from '@/api/types';
import { toUtc } from '@/lib/time';
import type { DemoService, DemoState } from './state';

export const ZONE = 'Asia/Baku';
const MAIN = 'branch-main';
const SEASIDE = 'branch-seaside';

const branches: Branch[] = [
  { id: MAIN, name: 'Main Branch', address: '123 Main Street', timezone: ZONE },
  { id: SEASIDE, name: 'Seaside Branch', address: '8 Boulevard', timezone: ZONE },
];

function service(
  id: string,
  name: string,
  durationMinutes: number,
  price: number,
  color: string,
  branchIds = [MAIN, SEASIDE],
): DemoService {
  return {
    id,
    name,
    durationMinutes,
    color,
    branchIds,
    price: String(price),
    currency: 'AZN',
    description: null,
    bufferAfterMinutes: 0,
  };
}

const services = [
  service('consultation', 'Consultation', 30, 30, '#a4d4c5'),
  service('physiotherapy', 'Physiotherapy', 45, 55, '#b8a4ed', [MAIN]),
  service('massage', 'Massage', 60, 65, '#ff4d8b'),
  service('facial', 'Facial', 90, 90, '#e8b94a'),
];

function specialist(id: string, displayName: string, serviceIds: string[], branchIds: string[]) {
  return {
    id,
    displayName,
    description: null,
    isBookable: true,
    serviceAssignments: serviceIds.map((serviceId) => ({ serviceId })),
    branchAssignments: branchIds.map((branchId) => ({ branchId })),
  } satisfies Staff;
}

const staff = [
  specialist(
    'leyla',
    'Leyla Aliyeva',
    ['consultation', 'physiotherapy', 'massage', 'facial'],
    [MAIN],
  ),
  specialist('kamran', 'Kamran Huseynov', ['consultation', 'physiotherapy', 'massage'], [MAIN]),
  specialist('nigar', 'Nigar Mammadova', ['consultation', 'massage', 'facial'], [SEASIDE]),
];

const WORKDAYS: DayOfWeek[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];

function shifts(staffId: string, branchId: string, days: DayOfWeek[], windows: string[]) {
  return days.flatMap((dayOfWeek) =>
    windows.map((window): WeeklySchedule => {
      const [startLocalTime = '', endLocalTime = ''] = window.split('-');
      return {
        id: `${staffId}-${dayOfWeek}-${startLocalTime}`,
        staffId,
        branchId,
        dayOfWeek,
        startLocalTime,
        endLocalTime,
        effectiveFrom: '2020-01-01T00:00:00.000Z',
        effectiveUntil: null,
      };
    }),
  );
}

const schedules = [
  ...shifts('leyla', MAIN, WORKDAYS, ['09:00-13:00', '14:00-18:00']),
  ...shifts('kamran', MAIN, WORKDAYS, ['10:00-14:00', '15:00-19:00']),
  ...shifts('nigar', SEASIDE, ['TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'], ['09:00-15:00']),
  ...shifts('nigar', SEASIDE, ['SATURDAY'], ['10:00-14:00']),
];

const CUSTOMER_NAMES = [
  'Aysel Quliyeva',
  'Murad Hasanov',
  'Rena Ismayilova',
  'Gunel Karimova',
  'Tural Abbasov',
  'Elvin Rzayev',
  'Sara Mehdiyeva',
  'Orkhan Safarov',
  'Lala Jafarova',
  'Narmin Babayeva',
  'Farid Guliyev',
  'Kamal Suleymanov',
  'Zaur Najafov',
  'Jala Ahmadova',
  'Anar Mustafayev',
  'Samir Bagirov',
  'Leman Hajiyeva',
  'Emin Valiyev',
  'Aydan Nabiyeva',
  'Rashad Ibrahimov',
  'Sevinj Orujova',
  'Vugar Agayev',
  'Nurana Salimova',
  'Togrul Hidayatov',
  'Fidan Asgarova',
  'Ilkin Zeynalov',
];

const customers = CUSTOMER_NAMES.map((name, index): Customer => {
  const [firstName = '', lastName = ''] = name.split(' ');
  return {
    id: `customer-${index + 1}`,
    firstName,
    lastName,
    phone: `+99455500${String(index + 1).padStart(4, '0')}`,
    email: `${firstName}.${lastName}@example.com`.toLowerCase(),
    notes: null,
  };
});

function timeOff(now: DateTime): ScheduleException[] {
  const nextWeek = now.startOf('week').plus({ weeks: 1 });
  return [
    {
      id: 'kamran-vacation',
      staffId: 'kamran',
      branchId: null,
      type: 'VACATION',
      startAt: toUtc(nextWeek.plus({ days: 3 })),
      endAt: toUtc(nextWeek.plus({ days: 5 })),
      reason: null,
    },
  ];
}

export function createCatalog(now: DateTime): DemoState {
  return {
    organization: {
      name: 'Acme Wellness Clinic',
      slug: 'acme-wellness',
      timezone: ZONE,
      currency: 'AZN',
    },
    user: {
      id: 'owner',
      email: 'owner@acme-wellness.test',
      firstName: 'Olivia',
      lastName: 'Owner',
      role: 'OWNER',
    },
    branches,
    services,
    staff,
    customers,
    schedules,
    exceptions: timeOff(now),
    bookings: [],
    holds: [],
  };
}
