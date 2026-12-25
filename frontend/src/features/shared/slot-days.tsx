import clsx from 'clsx';
import { DateTime } from 'luxon';
import type { SlotDay } from '@/api/types';

interface Props {
  days: SlotDay[];
  active: string;
  onChange: (date: string) => void;
}

export function SlotDays({ days, active, onChange }: Props) {
  return (
    <div className="flex gap-1.5 overflow-x-auto p-1 [scrollbar-width:thin]">
      {days.map(({ date }) => {
        const day = DateTime.fromISO(date);
        return (
          <button
            key={date}
            type="button"
            aria-pressed={date === active}
            aria-label={day.toFormat('cccc d LLLL')}
            onClick={() => onChange(date)}
            className={clsx(
              'grid min-h-14 min-w-14 place-content-center rounded-xl text-center leading-tight transition-colors',
              date === active ? 'bg-pine text-white' : 'bg-sand hover:bg-sand-deep',
            )}
          >
            <span className="text-sm">{day.toFormat('ccc')}</span>
            <span className="font-display font-semibold text-lg">{day.day}</span>
          </button>
        );
      })}
    </div>
  );
}
