import { Select as Base } from '@base-ui/react/select';
import { useId } from 'react';
import { Check, ChevronDown } from './icons';

export interface Option {
  value: string;
  label: string;
  color?: string;
}

interface Props {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}

function Swatch({ color }: { color?: string }) {
  if (!color) return null;
  return <span className="size-4 shrink-0 rounded-[5px]" style={{ background: color }} />;
}

export function Select({ label, value, options, onChange }: Props) {
  const labelId = useId();
  const selected = options.find((option) => option.value === value);

  return (
    <div className="grid gap-1.5">
      <span id={labelId} className="font-semibold text-sm">
        {label}
      </span>
      <Base.Root items={options} value={value} onValueChange={(next) => next && onChange(next)}>
        <Base.Trigger
          aria-labelledby={labelId}
          className="flex min-h-11 w-full items-center gap-2.5 rounded-xl bg-sand px-4 text-left hover:bg-sand-deep"
        >
          <Swatch color={selected?.color} />
          <Base.Value className="grow truncate">{selected?.label ?? 'Choose'}</Base.Value>
          <ChevronDown />
        </Base.Trigger>
        <Base.Portal>
          <Base.Positioner
            sideOffset={6}
            alignItemWithTrigger={false}
            className="z-10 outline-none"
          >
            <Base.Popup className="max-h-72 min-w-(--anchor-width) animate-pop overflow-y-auto rounded-xl bg-pine p-1.5 text-white shadow-xl outline-none">
              {options.map((option) => (
                <Base.Item
                  key={option.value}
                  value={option.value}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 outline-none data-highlighted:bg-white/15"
                >
                  <Swatch color={option.color} />
                  <Base.ItemText className="grow">{option.label}</Base.ItemText>
                  <Base.ItemIndicator>
                    <Check />
                  </Base.ItemIndicator>
                </Base.Item>
              ))}
            </Base.Popup>
          </Base.Positioner>
        </Base.Portal>
      </Base.Root>
    </div>
  );
}
