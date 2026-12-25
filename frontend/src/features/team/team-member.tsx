import { Link } from '@tanstack/react-router';
import type { Service, Staff, WeeklySchedule } from '@/api/types';
import { readableInk, serviceColor } from '@/lib/color';
import { WEEKDAYS, weekdayName } from '@/lib/time';

interface Props {
  member: Staff;
  services: Service[];
  schedules: WeeklySchedule[];
}

export function TeamMember({ member, services, schedules }: Props) {
  const offered = services.filter(({ id }) =>
    member.serviceAssignments.some(({ serviceId }) => serviceId === id),
  );

  return (
    <li className="grid gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="font-display font-semibold text-2xl">{member.displayName}</h2>
        <ul className="flex flex-wrap gap-1.5">
          {offered.map(({ id, name, color }) => {
            const background = serviceColor(color);
            return (
              <li
                key={id}
                className="rounded-full px-3 py-1 font-medium text-sm"
                style={{ background, color: readableInk(background) }}
              >
                {name}
              </li>
            );
          })}
        </ul>
        <Link
          to="/"
          search={{ staff: member.id }}
          className="ml-auto underline underline-offset-4 max-sm:ml-0"
        >
          See the week
        </Link>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(112px,1fr))] gap-2">
        {WEEKDAYS.map((day) => {
          const windows = schedules.filter(({ dayOfWeek }) => dayOfWeek === day);
          return (
            <li key={day} className="min-h-24 rounded-block bg-sand px-3.5 py-2.5">
              <span className="mb-1 block font-semibold">{weekdayName(day)}</span>
              {windows.length === 0 && <span className="text-muted">Off</span>}
              {windows.map(({ id, startLocalTime, endLocalTime }) => (
                <span key={id} className="block text-body text-sm tabular-nums">
                  {startLocalTime} to {endLocalTime}
                </span>
              ))}
            </li>
          );
        })}
      </ul>
    </li>
  );
}
