import clsx from 'clsx';
import type { CalendarDay } from './week-model';

interface Props {
  days: CalendarDay[];
  active: number;
  onChange: (index: number) => void;
}

export function DayPicker({ days, active, onChange }: Props) {
  return (
    <div className="mb-4 flex gap-1.5 md:hidden">
      {days.map(({ date }, index) => (
        <button
          key={date.toMillis()}
          type="button"
          aria-pressed={index === active}
          aria-label={date.toFormat('cccc d LLLL')}
          onClick={() => onChange(index)}
          className={clsx(
            'grid min-h-14 grow place-content-center rounded-xl text-center leading-tight',
            index === active ? 'bg-pine text-white' : 'bg-sand',
          )}
        >
          <span className="text-sm">{date.toFormat('ccc')}</span>
          <span className="font-display font-semibold text-lg">{date.day}</span>
        </button>
      ))}
    </div>
  );
}
