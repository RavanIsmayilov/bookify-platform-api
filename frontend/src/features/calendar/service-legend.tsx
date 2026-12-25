import type { Service } from '@/api/types';
import { serviceColor } from '@/lib/color';

export function ServiceLegend({ services }: { services: Service[] }) {
  return (
    <ul className="mt-9 hidden gap-3.5 lg:grid">
      {services.map((service) => (
        <li key={service.id} className="flex items-center gap-3">
          <span
            className="size-5 shrink-0 rounded-[7px]"
            style={{ background: serviceColor(service.color) }}
          />
          <span className="font-medium">{service.name}</span>
          <span className="ml-auto text-muted">{service.durationMinutes} min</span>
        </li>
      ))}
      <li className="flex items-center gap-3">
        <span className="hatched size-5 shrink-0 rounded-[7px] bg-[#b9b19a]" />
        <span className="font-medium">Not confirmed yet</span>
      </li>
    </ul>
  );
}
