import type { ReactNode } from 'react';

interface Props {
  title: string;
  intro?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}

export function Page({ title, intro, aside, children }: Props) {
  return (
    <main className="mx-auto grid max-w-[1440px] gap-x-11 gap-y-8 px-5 pt-4 pb-16 lg:grid-cols-[292px_minmax(0,1fr)] lg:px-12 lg:pt-8">
      <div>
        <h1 className="mt-1 text-balance font-display font-semibold text-[44px] leading-none tracking-[-0.03em] lg:text-[60px]">
          {title}
        </h1>
        {intro && <div className="mt-4 text-body">{intro}</div>}
        {aside && <div className="mt-6">{aside}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </main>
  );
}
