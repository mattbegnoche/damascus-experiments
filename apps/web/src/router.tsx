import type { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  notFound,
  Outlet,
  type RouterHistory,
  redirect,
  stripSearchParams,
} from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { z } from 'zod';
import { experimentsQuery, resultsQuery, sessionQuery, sitesQuery } from './api/queries';
import { SignInPage } from './auth/SignInPage';
import { ExperimentPage } from './experiments/ExperimentPage';
import { ExperimentsPage } from './experiments/ExperimentsPage';
import { STATUS_FILTERS } from './experiments/filters';
import { AppShell } from './layout/AppShell';
import { NotFoundPage, RootNotFoundPage } from './layout/NotFoundPage';
import { PendingPage } from './layout/PendingPage';
import { RouteError } from './layout/RouteError';
import { SIGN_IN_PATH, safeRedirect } from './paths';
import { NoSitesPage } from './sites/NoSitesPage';

export interface RouterContext {
  readonly queryClient: QueryClient;
}

function RootLayout(): ReactElement {
  return (
    <div className="dx-root app-root">
      <Outlet />
    </div>
  );
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: RootNotFoundPage,
});

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: SIGN_IN_PATH,
  validateSearch: z.object({ redirect: z.string().optional().catch(undefined) }),
  beforeLoad: async ({ context, search }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery);
    if (session.signedIn) {
      // Only ever on into this app, whatever the address asks for.
      throw redirect({ href: safeRedirect(search.redirect) ?? '/', replace: true });
    }
  },
  component: SignInPage,
});

/** Every page behind sign-in, with the sidebar. */
const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'app',
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery);
    if (!session.signedIn) {
      throw redirect({ to: SIGN_IN_PATH, search: { redirect: location.href } });
    }
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(sitesQuery),
  component: AppShell,
});

const homeRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/',
  beforeLoad: async ({ context }) => {
    const [firstSite] = await context.queryClient.ensureQueryData(sitesQuery);
    if (firstSite) {
      throw redirect({ to: '/sites/$siteId', params: { siteId: firstSite.id }, replace: true });
    }
  },
  component: NoSitesPage,
});

const siteRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/sites/$siteId',
  validateSearch: z.object({ status: z.enum(STATUS_FILTERS).default('all').catch('all') }),
  // All is the default, so its address is the plain one.
  search: { middlewares: [stripSearchParams({ status: 'all' })] },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(experimentsQuery(params.siteId)),
  component: ExperimentsPage,
});

const experimentRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/sites/$siteId/experiments/$experimentId',
  validateSearch: z.object({ goal: z.string().optional().catch(undefined) }),
  loader: async ({ context, params }) => {
    const experiments = await context.queryClient.ensureQueryData(experimentsQuery(params.siteId));
    const experiment = experiments.find((candidate) => candidate.id === params.experimentId);
    if (!experiment) {
      throw notFound();
    }
    // A draft has no results to ask for until it launches.
    if (experiment.periodStartedAt !== null) {
      await context.queryClient.ensureQueryData(resultsQuery(experiment.id));
    }
  },
  component: ExperimentPage,
  // Set here, not only as the default: the router looks for the nearest route
  // with its own, and without one the root's page would replace the sidebar.
  notFoundComponent: NotFoundPage,
});

const routeTree = rootRoute.addChildren([
  signInRoute,
  appRoute.addChildren([homeRoute, siteRoute, experimentRoute]),
]);

/** The app's routes. Tests pass a memory history; in the browser it uses the address bar. */
export function createAppRouter(queryClient: QueryClient, history?: RouterHistory) {
  return createRouter({
    routeTree,
    context: { queryClient },
    history,
    defaultPreload: 'intent',
    // TanStack Query knows when data is stale, so the router always asks it.
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: NotFoundPage,
    defaultPendingComponent: PendingPage,
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
