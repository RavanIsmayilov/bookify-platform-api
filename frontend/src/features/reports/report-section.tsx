import clsx from 'clsx';
import type { ReactNode } from 'react';

interface Props {
  title: string;
  wide?: boolean;
  children: ReactNode;
}

export function ReportSection({ title, wide, children }: Props) {
  return (
    <section className={clsx('min-w-0', wide && 'xl:col-span-2')}>
      <h2 className="mb-4 font-display font-semibold text-2xl">{title}</h2>
      {children}
    </section>
  );
}
