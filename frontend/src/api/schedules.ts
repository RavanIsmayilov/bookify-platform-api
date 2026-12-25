import { queryOptions } from '@tanstack/react-query';
import { request } from './http';
import type { ExceptionType, ScheduleException, WeeklySchedule } from './types';

export interface NewException {
  staffId?: string;
  type: ExceptionType;
  startAt: string;
  endAt: string;
  reason?: string;
}

export const weeklySchedulesQuery = queryOptions({
  queryKey: ['schedules', 'weekly'],
  queryFn: () => request<WeeklySchedule[]>('GET', 'schedules/weekly'),
});

export const exceptionsQuery = queryOptions({
  queryKey: ['schedules', 'exceptions'],
  queryFn: () => request<ScheduleException[]>('GET', 'schedules/exceptions'),
});

export function createException(body: NewException) {
  return request<ScheduleException>('POST', 'schedules/exceptions', { body });
}

export function deleteException(id: string) {
  return request<void>('DELETE', `schedules/exceptions/${id}`);
}
