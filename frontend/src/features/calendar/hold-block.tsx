import type { CSSProperties } from 'react';
import type { ActiveHold } from '@/api/types';
import { plural } from '@/lib/format';
import { useNow } from '@/lib/use-now';

export function HoldBlock({ hold, style }: { hold: ActiveHold; style: CSSProperties }) {
  const now = useNow(10_000);
  const left = Math.max(1, Math.ceil((Date.parse(hold.expiresAt) - now) / 60_000));
  return (
    <div
      style={style}
      className="absolute inset-x-0 overflow-hidden rounded-block border-[2.5px] border-pink bg-canvas px-3 py-1 leading-tight"
    >
      <strong className="block font-display font-semibold text-[17px]">On hold</strong>
      <span className="text-sm">{plural(left, 'minute')} left</span>
    </div>
  );
}
