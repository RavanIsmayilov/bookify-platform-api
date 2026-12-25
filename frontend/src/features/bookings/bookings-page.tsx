import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { type BookingFilters, bookingsQuery } from '@/api/bookings';
import { servicesQuery } from '@/api/organization';
import type { BookingStatus } from '@/api/types';
import { BOOKING_VIEWS } from '@/app/search';
import { useWorkspace } from '@/app/workspace';
import { BookingDialog } from '@/features/shared/booking-dialog';
import { NewBookingDialog } from '@/features/shared/new-booking-dialog';
import { STATUS_LABELS } from '@/features/shared/status';
import { plural } from '@/lib/format';
import { nowIn, toUtc } from '@/lib/time';
import { Button } from '@/ui/button';
import { ChoicePills } from '@/ui/choice-pills';
import { EmptyNotice, ErrorNotice, Loading } from '@/ui/notice';
import { Page } from '@/ui/page';
import { Pager } from '@/ui/pager';
import { BookingDays } from './booking-days';

const route = getRouteApi('/shell/bookings');
const PAGE_SIZE = 20;

type View = (typeof BOOKING_VIEWS)[number];

const viewOptions = BOOKING_VIEWS.map((view) => ({
  value: view,
  label: view === 'upcoming' ? 'Coming up' : STATUS_LABELS[view],
}));

function toFilters(view: View, page: number, today: string): BookingFilters {
  if (view === 'upcoming') return { page, pageSize: PAGE_SIZE, from: today, sortOrder: 'asc' };
  return { page, pageSize: PAGE_SIZE, status: view as BookingStatus, sortOrder: 'desc' };
}

export default function BookingsPage() {
  const { view = 'upcoming', page = 1, booking } = route.useSearch();
  const navigate = route.useNavigate();
  const { zone } = useWorkspace();
  const [creating, setCreating] = useState(false);
  const today = useMemo(() => toUtc(nowIn(zone).startOf('day')), [zone]);
  const { data, error } = useQuery(bookingsQuery(toFilters(view, page, today)));
  const services = useQuery(servicesQuery);

  const open = (id?: string) =>
    navigate({ search: (previous) => ({ ...previous, booking: id }), resetScroll: false });

  return (
    <Page
      title="Bookings"
      intro={data && <p>{plural(data.meta.totalItems, 'booking')} in this list.</p>}
      aside={<Button onClick={() => setCreating(true)}>New booking</Button>}
    >
      <div className="mb-6">
        <ChoicePills
          label="Show"
          value={view}
          options={viewOptions}
          onChange={(next) => navigate({ search: { view: next as View } })}
        />
      </div>
      <ErrorNotice error={error} />
      {!data && !error && <Loading label="Loading bookings" />}
      {data?.data.length === 0 && <EmptyNotice>No bookings here yet.</EmptyNotice>}
      {data && (
        <>
          <BookingDays bookings={data.data} services={services.data ?? []} onOpen={open} />
          <Pager
            meta={data.meta}
            onChange={(next) => navigate({ search: (previous) => ({ ...previous, page: next }) })}
          />
        </>
      )}
      {booking && <BookingDialog id={booking} onClose={() => open()} />}
      {creating && <NewBookingDialog draft={{}} onClose={() => setCreating(false)} />}
    </Page>
  );
}
