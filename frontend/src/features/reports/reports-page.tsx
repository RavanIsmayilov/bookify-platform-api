import { useMutation, useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { useMemo } from 'react';
import { servicesQuery } from '@/api/organization';
import { downloadBookings, reportQuery } from '@/api/reports';
import { useWorkspace } from '@/app/workspace';
import { serviceColor } from '@/lib/color';
import { money, plural } from '@/lib/format';
import { nowIn, toUtc } from '@/lib/time';
import { Button } from '@/ui/button';
import { ChoicePills } from '@/ui/choice-pills';
import { EmptyNotice, ErrorNotice, Loading } from '@/ui/notice';
import { Page } from '@/ui/page';
import { BarList } from './bar-list';
import { HoursChart } from './hours-chart';
import { ReportSection } from './report-section';
import { StatusShare } from './status-share';

const route = getRouteApi('/shell/reports');

const RANGES = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
];

function saveFile(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function ReportsPage() {
  const { days = '30' } = route.useSearch();
  const navigate = route.useNavigate();
  const { zone, organization } = useWorkspace();
  const range = useMemo(() => {
    const now = nowIn(zone);
    return {
      from: toUtc(now.startOf('day').minus({ days: Number(days) })),
      to: toUtc(now),
      timezone: zone,
    };
  }, [days, zone]);
  const { data, error } = useQuery(reportQuery(range));
  const services = useQuery(servicesQuery);
  const download = useMutation({
    mutationFn: () => downloadBookings(range),
    onSuccess: (blob) => saveFile(blob, 'bookings.csv'),
  });
  const total = data?.statuses.reduce((sum, { count }) => sum + count, 0) ?? 0;
  const colorOf = (id: string) => services.data?.find((service) => service.id === id)?.color;

  return (
    <Page
      title={data ? `${money(data.revenue.grossRevenue, organization.currency)} paid` : 'Reports'}
      intro={data && <p>From {plural(data.revenue.paymentCount, 'payment')} in this period.</p>}
      aside={
        <Button variant="quiet" busy={download.isPending} onClick={() => download.mutate()}>
          Download as CSV
        </Button>
      }
    >
      <div className="mb-8">
        <ChoicePills
          label="Period"
          value={days}
          options={RANGES}
          onChange={(next) => navigate({ search: { days: next as '7' | '30' | '90' } })}
        />
      </div>
      <ErrorNotice error={error ?? download.error} />
      {!data && !error && <Loading label="Loading reports" />}
      {data && total === 0 && <EmptyNotice>Nothing was booked in this period.</EmptyNotice>}
      {data && total > 0 && (
        <div className="grid gap-x-12 gap-y-12 xl:grid-cols-2">
          <ReportSection title={`How ${plural(total, 'booking')} ended`} wide>
            <StatusShare statuses={data.statuses} total={total} />
          </ReportSection>
          <ReportSection title="What people book">
            <BarList
              rows={data.services.map(({ serviceId, serviceName, count }) => ({
                id: serviceId,
                label: serviceName,
                value: count,
                text: String(count),
                color: serviceColor(colorOf(serviceId)),
              }))}
            />
          </ReportSection>
          <ReportSection title="What each specialist brings in">
            <BarList
              rows={data.staff.map(({ staffId, staffName, revenue }) => ({
                id: staffId,
                label: staffName,
                value: Number(revenue),
                text: money(revenue, organization.currency),
                color: 'var(--color-pine)',
              }))}
            />
          </ReportSection>
          <ReportSection title="When appointments start" wide>
            <HoursChart hours={data.hours} />
          </ReportSection>
        </div>
      )}
    </Page>
  );
}
