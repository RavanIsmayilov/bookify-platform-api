import type { ReactNode } from 'react';

export function ErrorNotice({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-xl bg-pink/20 px-4 py-3 font-medium">
      {error instanceof Error ? error.message : 'Something went wrong. Try again.'}
    </p>
  );
}

export function EmptyNotice({ children }: { children: ReactNode }) {
  return <p className="rounded-block bg-sand px-5 py-6 text-body">{children}</p>;
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="grid gap-2">
      <span className="h-16 animate-pulse rounded-block bg-sand" />
      <span className="h-16 animate-pulse rounded-block bg-sand" />
      <span className="h-16 animate-pulse rounded-block bg-sand" />
    </div>
  );
}
