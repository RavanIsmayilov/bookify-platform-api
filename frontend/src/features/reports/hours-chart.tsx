import { plural } from '@/lib/format';

export function HoursChart({ hours }: { hours: { hourOfDay: number; count: number }[] }) {
  const counts = new Map(hours.map(({ hourOfDay, count }) => [hourOfDay, count]));
  const first = Math.min(...counts.keys());
  const last = Math.max(...counts.keys());
  const max = Math.max(...counts.values());
  const bars = Array.from({ length: last - first + 1 }, (_, index) => first + index);

  return (
    <ul className="flex h-52 items-end gap-1 sm:gap-2">
      {bars.map((hour) => {
        const count = counts.get(hour) ?? 0;
        const label = `${String(hour).padStart(2, '0')}:00`;
        return (
          <li
            key={hour}
            aria-label={`${label}, ${plural(count, 'appointment')}`}
            className="group flex h-full min-w-0 max-w-24 flex-1 flex-col justify-end text-center"
          >
            <span className="mb-1 text-sm tabular-nums">{count}</span>
            <span
              className="min-h-0.5 rounded-t-md bg-lavender group-hover:bg-pine"
              style={{ height: `${(count / max) * 70}%` }}
            />
            <span className="mt-2 text-muted text-xs tabular-nums sm:text-sm">{label}</span>
          </li>
        );
      })}
    </ul>
  );
}
