import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, Outlet } from '@tanstack/react-router';
import { organizationQuery, userQuery } from '@/api/organization';
import { useSession } from '@/api/session';
import { ErrorNotice } from '@/ui/notice';
import { AccountMenu } from './account-menu';
import { DemoNote } from './demo-note';
import { type Workspace, WorkspaceProvider } from './workspace';

const LINKS = [
  { to: '/', label: 'Calendar' },
  { to: '/bookings', label: 'Bookings' },
  { to: '/customers', label: 'Customers' },
  { to: '/team', label: 'Team' },
  { to: '/reports', label: 'Reports' },
] as const;

function MainNav({ workspace }: { workspace: Workspace }) {
  const links = LINKS.filter(
    ({ to }) => workspace.canManage || (to !== '/team' && to !== '/reports'),
  );
  return (
    <header className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-8 px-5 pt-4 lg:px-12">
      <Link to="/" className="mr-2 font-bold font-display text-[27px] tracking-tight">
        Bookify
      </Link>
      <nav
        aria-label="Main"
        className="-mx-5 order-last flex w-[calc(100%+2.5rem)] justify-between gap-3 overflow-x-auto px-5 text-[15px] [scrollbar-width:none] md:order-none md:mx-0 md:w-auto md:gap-6 md:px-0 md:text-base"
      >
        {links.map(({ to, label }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === '/', includeSearch: false }}
            className="flex min-h-11 items-center text-muted hover:text-ink aria-[current=page]:font-semibold aria-[current=page]:text-ink"
          >
            {label}
          </Link>
        ))}
      </nav>
      <AccountMenu workspace={workspace} />
    </header>
  );
}

export function AppShell() {
  const signedIn = useSession();
  const organization = useQuery({ ...organizationQuery, enabled: signedIn !== null });
  const user = useQuery({ ...userQuery, enabled: signedIn !== null });

  if (!signedIn) return <Navigate to="/sign-in" />;
  const error = organization.error ?? user.error;
  if (error) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <ErrorNotice error={error} />
      </main>
    );
  }
  if (!organization.data || !user.data) return null;

  const workspace = {
    organization: organization.data,
    user: user.data,
    zone: organization.data.timezone,
    canManage: user.data.role !== 'STAFF',
  };

  return (
    <WorkspaceProvider value={workspace}>
      {import.meta.env.VITE_DEMO && <DemoNote />}
      <MainNav workspace={workspace} />
      <Outlet />
    </WorkspaceProvider>
  );
}
