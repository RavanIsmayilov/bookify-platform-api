import type { Booking, Service } from '@/api/types';
import { useWorkspace } from '@/app/workspace';
import { inZone, isoDate, longDay } from '@/lib/time';
import { BookingRow } from './booking-row';

interface Props {
  bookings: Booking[];
  services: Service[];
  onOpen: (id: string) => void;
}

export function BookingDays({ bookings, services, onOpen }: Props) {
  const { zone } = useWorkspace();
  const days = Object.entries(
    Object.groupBy(bookings, ({ startAt }) => isoDate(inZone(startAt, zone))),
  );

  return (
    <div className="grid gap-8">
      {days.map(([date, entries = []]) => (
        <section key={date}>
          <h2 className="mb-2.5 font-display font-semibold text-xl">
            {longDay(inZone(date, zone))}
          </h2>
          <ul className="grid gap-1.5">
            {entries.map((booking) => (
              <BookingRow
                key={booking.id}
                booking={booking}
                color={services.find(({ id }) => id === booking.serviceId)?.color}
                onOpen={() => onOpen(booking.id)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
