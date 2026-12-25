import { Link } from '@tanstack/react-router';

export function NotFound() {
  return (
    <main className="grid min-h-dvh place-content-center gap-5 px-5 text-center">
      <h1 className="font-display font-semibold text-5xl tracking-tight">
        This page doesn’t exist
      </h1>
      <Link to="/" className="underline underline-offset-4">
        Open the calendar
      </Link>
    </main>
  );
}
