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
import {
  conversionCountsQuery,
  experimentsQuery,
  findingQuery,
  goalsQuery,
  resultsQuery,
  sessionQuery,
  siteFindingsQuery,
  sitesQuery,
} from './api/queries';
import { SignInPage } from './auth/SignInPage';
import { ConversionsPage } from './conversions/ConversionsPage';
import { ExperimentPage } from './experiments/ExperimentPage';
import { ExperimentsPage } from './experiments/ExperimentsPage';
import { STATUS_FILTERS } from './experiments/filters';
import { EXPERIMENT_TABS, ranAndEnded } from './experiments/tabs';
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

/** One test: a goal's results, or for a test that ran and ended, its findings tab. */
const experimentRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/sites/$siteId/experiments/$experimentId',
  validateSearch: z.object({
    goal: z.string().optional().catch(undefined),
    tab: z.enum(EXPERIMENT_TABS).optional().catch(undefined),
  }),
  loader: async ({ context, params }) => {
    const { queryClient } = context;
    const experiments = await queryClient.ensureQueryData(experimentsQuery(params.siteId));
    const experiment = experiments.find((candidate) => candidate.id === params.experimentId);
    if (!experiment) {
      throw notFound();
    }
    // A draft has no results to ask for until it launches.
    if (experiment.periodStartedAt === null) {
      return;
    }
    // The write-ups wait with the results but never fail the page; their tab says if they didn't load.
    const findings = ranAndEnded(experiment)
      ? [
          queryClient.prefetchQuery(findingQuery(experiment.id)),
          queryClient.prefetchQuery(siteFindingsQuery(params.siteId)),
        ]
      : [];
    await Promise.all([queryClient.ensureQueryData(resultsQuery(experiment.id)), ...findings]);
  },
  component: ExperimentPage,
  // Set here, not only as the default: the router looks for the nearest route
  // with its own, and without one the root's page would replace the sidebar.
  notFoundComponent: NotFoundPage,
});

/** A site's goals, with one open in the editor: its ID, or `new`. */
const conversionsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/sites/$siteId/conversions',
  validateSearch: z.object({ goal: z.string().optional().catch(undefined) }),
  loader: async ({ context, params }) => {
    // The counts only add to the list, so the page neither waits for them nor fails with them.
    void context.queryClient.prefetchQuery(conversionCountsQuery(params.siteId));
    await Promise.all([
      context.queryClient.ensureQueryData(goalsQuery(params.siteId)),
      context.queryClient.ensureQueryData(experimentsQuery(params.siteId)),
    ]);
  },
  component: ConversionsPage,
  notFoundComponent: NotFoundPage,
});

const routeTree = rootRoute.addChildren([
  signInRoute,
  appRoute.addChildren([homeRoute, siteRoute, experimentRoute, conversionsRoute]),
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
