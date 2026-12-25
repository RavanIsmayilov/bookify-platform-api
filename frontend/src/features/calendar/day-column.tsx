import clsx from 'clsx';
import type { Service } from '@/api/types';
import { useWorkspace } from '@/app/workspace';
import { isoDate } from '@/lib/time';
import type { WorkWindow } from '@/lib/working-hours';
import { BookingBlock } from './booking-block';
import { GapBlock } from './gap-block';
import { HOUR_HEIGHT, place } from './geometry';
import { HoldBlock } from './hold-block';
import type { CalendarDay, CalendarWeek } from './week-model';

export interface GapPick {
  branchId: string;
  date: string;
  startsAt: number;
}

interface Props {
  day: CalendarDay;
  week: CalendarWeek;
  services: Service[];
  isToday: boolean;
  isActive: boolean;
  onOpenBooking: (id: string) => void;
  onPickGap: (gap: GapPick) => void;
}

export function DayColumn({
  day,
  week,
  services,
  isToday,
  isActive,
  onOpenBooking,
  onPickGap,
}: Props) {
  const { canManage, zone } = useWorkspace();
  const { date } = day;
  const at = (start: number, end: number) => place({ start, end }, date, week.firstHour);
  const colorOf = (serviceId: string) => services.find(({ id }) => id === serviceId)?.color;
  const pick = (gap: WorkWindow) =>
    onPickGap({ branchId: gap.branchId, date: isoDate(date), startsAt: gap.start });

  return (
    <div className={clsx('min-w-0 md:block', !isActive && 'max-md:hidden')}>
      <h3
        aria-current={isToday ? 'date' : undefined}
        className={clsx(
          'flex h-11 justify-between px-1 font-display font-semibold text-xl max-md:hidden',
          isToday && 'text-pink-deep',
        )}
      >
        {date.toFormat(week.days.length > 5 ? 'ccc' : 'cccc')}
        <span className={clsx(!isToday && 'text-muted')}>{date.day}</span>
      </h3>
      <div className="relative" style={{ height: (week.lastHour - week.firstHour) * HOUR_HEIGHT }}>
        {day.closure && canManage && (
          <p className="h-full rounded-block border-2 border-sand px-3.5 py-2.5 text-muted">
            {day.closure}
          </p>
        )}
        {day.gaps.map((gap) => (
          <GapBlock
            key={gap.start}
            gap={gap}
            zone={zone}
            style={at(gap.start, gap.end)}
            onPick={() => pick(gap)}
          />
        ))}
        {day.holds.map((hold) => (
          <HoldBlock
            key={hold.id}
            hold={hold}
            style={at(Date.parse(hold.startAt), Date.parse(hold.blockedUntil))}
          />
        ))}
        {day.bookings.map((booking) => (
          <BookingBlock
            key={booking.id}
            booking={booking}
            color={colorOf(booking.serviceId)}
            zone={zone}
            style={at(Date.parse(booking.startAt), Date.parse(booking.serviceEndAt))}
            onOpen={() => onOpenBooking(booking.id)}
          />
        ))}
      </div>
    </div>
  );
}
