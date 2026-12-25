import { type ComponentProps, useId } from 'react';

interface Props extends ComponentProps<'input'> {
  label: string;
  error?: string;
}

export function Field({ label, error, ...props }: Props) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-semibold text-sm">
        {label}
      </label>
      <input
        id={id}
        {...props}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="min-h-11 w-full rounded-xl bg-sand px-4 text-base placeholder:text-muted aria-invalid:outline-2 aria-invalid:outline-pink-deep"
      />
      {error && (
        <span id={`${id}-error`} className="text-pink-deep text-sm">
          {error}
        </span>
      )}
    </div>
  );
}
