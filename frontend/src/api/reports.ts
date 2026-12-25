import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { request, requestBlob } from './http';
import type { BookingStatus } from './types';

export interface ReportRange {
  from: string;
  to: string;
  timezone: string;
}

export interface Report {
  statuses: { status: BookingStatus; count: number }[];
  services: { serviceId: string; serviceName: string; count: number }[];
  staff: { staffId: string; staffName: string; bookingCount: number; revenue: string }[];
  hours: { hourOfDay: number; count: number }[];
  revenue: { grossRevenue: string; refunded: string; paymentCount: number };
}

async function fetchReport({ from, to, timezone }: ReportRange): Promise<Report> {
  const query = { from, to };
  const [statuses, services, staff, hours, revenue] = await Promise.all([
    request<Report['statuses']>('GET', 'reports/bookings-by-status', { query }),
    request<Report['services']>('GET', 'reports/service-popularity', { query }),
    request<Report['staff']>('GET', 'reports/staff-utilization', { query }),
    request<Report['hours']>('GET', 'reports/busiest-hours', { query: { ...query, timezone } }),
    request<Report['revenue']>('GET', 'reports/revenue', { query }),
  ]);
  return { statuses, services, staff, hours, revenue };
}

export const reportQuery = (range: ReportRange) =>
  queryOptions({
    queryKey: ['bookings', 'report', range],
    queryFn: () => fetchReport(range),
    placeholderData: keepPreviousData,
  });

export function downloadBookings({ from, to }: ReportRange) {
  return requestBlob('reports/export/bookings.csv', { from, to });
}
