import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { servicesQuery, staffQuery } from '@/api/organization';
import { exceptionsQuery, weeklySchedulesQuery } from '@/api/schedules';
import { plural } from '@/lib/format';
import { Button } from '@/ui/button';
import { ErrorNotice, Loading } from '@/ui/notice';
import { Page } from '@/ui/page';
import { TeamMember } from './team-member';
import { TimeOffDialog } from './time-off-dialog';
import { TimeOffList } from './time-off-list';

export default function TeamPage() {
  const [adding, setAdding] = useState(false);
  const staff = useQuery(staffQuery);
  const services = useQuery(servicesQuery);
  const schedules = useQuery(weeklySchedulesQuery);
  const exceptions = useQuery(exceptionsQuery);
  const error = staff.error ?? services.error ?? schedules.error ?? exceptions.error;
  const ready = staff.data && services.data && schedules.data && exceptions.data;

  return (
    <Page
      title="Team"
      intro={
        staff.data && (
          <p>{plural(staff.data.length, 'specialist')} and the hours they work each week.</p>
        )
      }
      aside={<Button onClick={() => setAdding(true)}>Add time off</Button>}
    >
      <ErrorNotice error={error} />
      {!ready && !error && <Loading label="Loading the team" />}
      {ready && (
        <div className="grid gap-10">
          <ul className="grid gap-8">
            {staff.data.map((member) => (
              <TeamMember
                key={member.id}
                member={member}
                services={services.data}
                schedules={schedules.data.filter(({ staffId }) => staffId === member.id)}
              />
            ))}
          </ul>
          <TimeOffList staff={staff.data} exceptions={exceptions.data} />
        </div>
      )}
      {adding && staff.data && (
        <TimeOffDialog staff={staff.data} onClose={() => setAdding(false)} />
      )}
    </Page>
  );
}
