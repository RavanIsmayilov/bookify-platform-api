import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
  redirect,
} from '@tanstack/react-router';
import { session } from '@/api/session';
import { SignInPage } from '@/features/auth/sign-in-page';
import { AppShell } from './app-shell';
import { NotFound } from './not-found';
import { bookingsSearch, calendarSearch, customersSearch, reportsSearch } from './search';

const rootRoute = createRootRoute({ component: Outlet, notFoundComponent: NotFound });

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-in',
  component: SignInPage,
});

const bookingPageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/book/$slug',
  component: lazyRouteComponent(() => import('@/features/booking-page/booking-page')),
});

const shellRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'shell',
  component: AppShell,
  beforeLoad: () => {
    if (!session.get()) throw redirect({ to: '/sign-in' });
  },
});

const calendarRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/',
  validateSearch: calendarSearch,
  component: lazyRouteComponent(() => import('@/features/calendar/calendar-page')),
});

const bookingsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/bookings',
  validateSearch: bookingsSearch,
  component: lazyRouteComponent(() => import('@/features/bookings/bookings-page')),
});

const customersRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/customers',
  validateSearch: customersSearch,
  component: lazyRouteComponent(() => import('@/features/customers/customers-page')),
});

const teamRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/team',
  component: lazyRouteComponent(() => import('@/features/team/team-page')),
});

const reportsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/reports',
  validateSearch: reportsSearch,
  component: lazyRouteComponent(() => import('@/features/reports/reports-page')),
});

const routeTree = rootRoute.addChildren([
  signInRoute,
  bookingPageRoute,
  shellRoute.addChildren([calendarRoute, bookingsRoute, customersRoute, teamRoute, reportsRoute]),
]);

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
