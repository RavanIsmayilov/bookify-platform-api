import clsx from 'clsx';
import type { ComponentProps } from 'react';

interface Props extends ComponentProps<'button'> {
  label: string;
}

export function IconButton({ label, className, ...props }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className={clsx(
        'grid size-11 place-items-center rounded-xl transition-colors hover:bg-sand disabled:cursor-not-allowed disabled:opacity-35',
        className,
      )}
    />
  );
}
