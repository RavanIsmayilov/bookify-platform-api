import { DateTime } from 'luxon';
import type { CSSProperties } from 'react';
import { clock } from '@/lib/time';
import type { WorkWindow } from '@/lib/working-hours';

interface Props {
  gap: WorkWindow;
  zone: string;
  style: CSSProperties;
  onPick: () => void;
}

export function GapBlock({ gap, zone, style, onPick }: Props) {
  const from = DateTime.fromMillis(gap.start, { zone });
  const until = clock(DateTime.fromMillis(gap.end, { zone }));
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={`Free on ${from.toFormat('cccc')} from ${clock(from)} to ${until}. Add a booking`}
      style={style}
      className="group absolute inset-x-0 flex items-start rounded-block bg-sand px-3 py-1.5 text-left text-[#5c5746] text-sm transition-colors hover:bg-sand-deep hover:text-ink"
    >
      <span className="group-hover:hidden">Free {clock(from)}</span>
      <span className="hidden font-semibold group-hover:inline">Add booking</span>
    </button>
  );
}
