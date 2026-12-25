import clsx from 'clsx';
import type { ComponentProps } from 'react';

const VARIANTS = {
  primary: 'bg-ink text-white hover:bg-pine',
  quiet: 'bg-sand text-ink hover:bg-sand-deep',
  danger: 'bg-pink-deep text-white hover:bg-ink',
};

interface Props extends ComponentProps<'button'> {
  variant?: keyof typeof VARIANTS;
  busy?: boolean;
}

export function Button({ variant = 'primary', busy, className, disabled, ...props }: Props) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={clsx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 font-semibold text-[15px] transition-colors disabled:cursor-not-allowed disabled:opacity-45',
        VARIANTS[variant],
        className,
      )}
    />
  );
}
