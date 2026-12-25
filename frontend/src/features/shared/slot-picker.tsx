import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { type SlotFetcher, slotsQuery } from '@/api/bookings';
import type { Slot } from '@/api/types';
import { clock, inZone, isoDate, nowIn, weekLabel } from '@/lib/time';
import { IconButton } from '@/ui/icon-button';
import { ChevronLeft, ChevronRight } from '@/ui/icons';
import { EmptyNotice, ErrorNotice, Loading } from '@/ui/notice';
import { SlotDays } from './slot-days';

const SPAN_DAYS = 14;

interface Props {
  fetcher: SlotFetcher;
  branchId: string;
  serviceId: string;
  staffId?: string;
  zone: string;
  initialDate?: string;
  preferredStart?: number;
  value: Slot | null;
  onChange: (slot: Slot | null) => void;
}

function uniqueTimes(slots: Slot[]) {
  return [...new Map(slots.map((slot) => [slot.startAt, slot])).values()];
}

export function SlotPicker(props: Props) {
  const { fetcher, zone, initialDate, preferredStart, value, onChange } = props;
  const today = nowIn(zone).startOf('day');
  const [from, setFrom] = useState(() =>
    initialDate ? DateTime.fromISO(initialDate, { zone }) : today,
  );
  const [date, setDate] = useState(initialDate);
  const until = from.plus({ days: SPAN_DAYS - 1 });
  const { data, error, isPending } = useQuery(
    slotsQuery(fetcher, {
      branchId: props.branchId,
      serviceId: props.serviceId,
      staffId: props.staffId || undefined,
      dateFrom: isoDate(from),
      dateTo: isoDate(until),
    }),
  );

  const day = data?.find((group) => group.date === date) ?? data?.[0];
  const times = uniqueTimes(day?.slots ?? []);

  useEffect(() => {
    if (!data || !preferredStart || value) return;
    const match = data
      .flatMap(({ slots }) => slots)
      .find(({ startAt }) => Date.parse(startAt) >= preferredStart);
    if (match) onChange(match);
  }, [data, preferredStart, value, onChange]);

  const shift = (days: number) => {
    setFrom(from.plus({ days }));
    setDate(undefined);
    onChange(null);
  };

  return (
    <section aria-label="Free times" className="grid gap-3">
      <div className="flex items-center gap-1">
        <h3 className="mr-auto font-display font-semibold text-lg">{weekLabel(from, until)}</h3>
        <IconButton
          label="Earlier dates"
          disabled={from <= today}
          onClick={() => shift(-Math.min(SPAN_DAYS, Math.ceil(from.diff(today, 'days').days)))}
        >
          <ChevronLeft />
        </IconButton>
        <IconButton label="Later dates" onClick={() => shift(SPAN_DAYS)}>
          <ChevronRight />
        </IconButton>
      </div>
      <ErrorNotice error={error} />
      {isPending && <Loading label="Looking for free times" />}
      {data && !day && <EmptyNotice>No free times here. Try later dates.</EmptyNotice>}
      {data && day && (
        <>
          <SlotDays
            days={data}
            active={day.date}
            onChange={(next) => {
              setDate(next);
              onChange(null);
            }}
          />
          <div className="grid max-h-60 grid-cols-4 gap-1.5 overflow-y-auto p-1 sm:grid-cols-6">
            {times.map((slot) => {
              const selected = slot.startAt === value?.startAt;
              return (
                <button
                  key={slot.startAt}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChange(slot)}
                  className={clsx(
                    'min-h-11 rounded-xl font-medium tabular-nums transition-colors',
                    selected ? 'bg-pink text-ink' : 'bg-sand hover:bg-sand-deep',
                  )}
                >
                  {clock(inZone(slot.startAt, zone))}
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
