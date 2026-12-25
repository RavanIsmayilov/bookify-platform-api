import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { useState } from 'react';
import { servicesQuery, staffQuery } from '@/api/organization';
import { BookingDialog } from '@/features/shared/booking-dialog';
import { type BookingDraft, NewBookingDialog } from '@/features/shared/new-booking-dialog';
import { firstWord, freeTime } from '@/lib/format';
import { isoDate } from '@/lib/time';
import { Button } from '@/ui/button';
import { ChoicePills } from '@/ui/choice-pills';
import { ErrorNotice, Loading } from '@/ui/notice';
import { Page } from '@/ui/page';
import { RoomHint } from './room-hint';
import { ServiceLegend } from './service-legend';
import { useCalendarWeek } from './use-calendar-week';
import { WeekGrid } from './week-grid';
import { WeekSwitcher } from './week-switcher';

const route = getRouteApi('/shell/');

export default function CalendarPage() {
  const { week: weekParam, staff: staffParam, booking } = route.useSearch();
  const navigate = route.useNavigate();
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const staff = useQuery(staffQuery);
  const services = useQuery(servicesQuery);
  const team = staff.data?.filter(({ isBookable }) => isBookable) ?? [];
  const selected = team.find(({ id }) => id === staffParam) ?? team[0];
  const { week, start, error } = useCalendarWeek(selected?.id ?? '', weekParam);

  const update = (next: { week?: string; staff?: string; booking?: string }) =>
    navigate({ search: (previous) => ({ ...previous, ...next }), resetScroll: false });

  const title = week ? freeTime(week.freeMinutes) : 'Your week';

  return (
    <Page
      title={title}
      intro={week && selected && <RoomHint week={week} name={firstWord(selected.displayName)} />}
      aside={
        <>
          <Button onClick={() => setDraft({ staffId: selected?.id })}>New booking</Button>
          <ServiceLegend services={services.data ?? []} />
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <ChoicePills
          label="Specialist"
          value={selected?.id ?? ''}
          options={team.map(({ id, displayName }) => ({ value: id, label: displayName }))}
          onChange={(id) => update({ staff: id })}
        />
        <WeekSwitcher
          start={start}
          days={week?.days}
          onChange={(date) => update({ week: isoDate(date) })}
        />
      </div>
      <ErrorNotice error={error ?? staff.error} />
      {!week && !error && <Loading label="Loading the week" />}
      {week && (
        <WeekGrid
          week={week}
          services={services.data ?? []}
          onOpenBooking={(id) => update({ booking: id })}
          onPickGap={(gap) => setDraft({ ...gap, staffId: selected?.id })}
        />
      )}
      {booking && <BookingDialog id={booking} onClose={() => update({ booking: undefined })} />}
      {draft && <NewBookingDialog draft={draft} onClose={() => setDraft(null)} />}
    </Page>
  );
}
