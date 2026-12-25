import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import type { Option } from './select';

interface Props {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}

export function ChoicePills({ label, value, options, onChange }: Props) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(String(next))}
      className="-mx-5 flex gap-1 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
    >
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          nativeButton
          render={<button type="button" />}
          className="min-h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-muted transition-colors hover:bg-sand data-checked:bg-pine data-checked:text-white"
        >
          {option.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
