import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import type { Service } from '@/api/types';
import { readableInk, serviceColor } from '@/lib/color';
import { money } from '@/lib/format';
import { Check } from '@/ui/icons';

interface Props {
  services: Service[];
  value: string;
  onChange: (id: string) => void;
}

export function ServiceChoice({ services, value, onChange }: Props) {
  return (
    <RadioGroup
      aria-label="Service"
      value={value}
      onValueChange={(next) => onChange(String(next))}
      className="grid gap-2"
    >
      {services.map((service) => {
        const background = serviceColor(service.color);
        return (
          <Radio.Root
            key={service.id}
            value={service.id}
            nativeButton
            render={<button type="button" />}
            style={{ background, color: readableInk(background) }}
            className="flex items-center gap-4 rounded-2xl px-5 py-4 text-left ring-ink transition-shadow data-checked:ring-[3px]"
          >
            <span className="grow">
              <strong className="block font-display font-semibold text-2xl leading-tight">
                {service.name}
              </strong>
              <span>
                {service.durationMinutes} minutes, {money(service.price, service.currency)}
              </span>
            </span>
            <Radio.Indicator>
              <Check />
            </Radio.Indicator>
          </Radio.Root>
        );
      })}
    </RadioGroup>
  );
}
