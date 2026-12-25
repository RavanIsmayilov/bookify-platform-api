import { useState } from 'react';
import type { Service } from '@/api/types';
import { useWorkspace } from '@/app/workspace';
import { nowIn } from '@/lib/time';
import { DayColumn, type GapPick } from './day-column';
import { DayPicker } from './day-picker';
import { HOUR_HEIGHT } from './geometry';
import type { CalendarWeek } from './week-model';

interface Props {
  week: CalendarWeek;
  services: Service[];
  onOpenBooking: (id: string) => void;
  onPickGap: (gap: GapPick) => void;
}

export function WeekGrid({ week, services, onOpenBooking, onPickGap }: Props) {
  const { zone } = useWorkspace();
  const today = nowIn(zone);
  const todayIndex = week.days.findIndex(({ date }) => date.hasSame(today, 'day'));
  const [picked, setPicked] = useState(Math.max(todayIndex, 0));
  const active = Math.min(picked, week.days.length - 1);
  const hours = Array.from(
    { length: week.lastHour - week.firstHour },
    (_, index) => week.firstHour + index,
  );

  return (
    <section aria-label="Week">
      <DayPicker days={week.days} active={active} onChange={setPicked} />
      <div
        className="grid grid-cols-[46px_1fr] gap-2 md:grid-cols-[46px_repeat(var(--days),minmax(0,1fr))]"
        style={{ '--days': week.days.length } as React.CSSProperties}
      >
        <div className="relative md:mt-11" aria-hidden="true">
          {hours.map((hour, index) => (
            <span
              key={hour}
              className="absolute right-1 text-[13px] text-muted tabular-nums"
              style={{ top: index * HOUR_HEIGHT }}
            >
              {String(hour).padStart(2, '0')}:00
            </span>
          ))}
        </div>
        {week.days.map((day, index) => (
          <DayColumn
            key={day.date.toMillis()}
            day={day}
            week={week}
            services={services}
            isToday={index === todayIndex}
            isActive={index === active}
            onOpenBooking={onOpenBooking}
            onPickGap={onPickGap}
          />
        ))}
      </div>
    </section>
  );
}
