import type { ConversionCount, Goal } from '../../src/api/schemas';
import type { StubRoute, StubRoutes } from './api';
import { SITE } from './fixtures';

const ALL_PAGES = { match: 'all', path: '/', ignoreQuery: true } as const;

/** Measured by every test in the fixtures. */
export const CLICK_GOAL: Goal = {
  id: 'goal_view_all',
  siteId: SITE.id,
  key: 'view-all-works',
  name: 'View All Click',
  type: 'click',
  settings: { page: ALL_PAGES },
  count: 'once',
};

export const CODE_GOAL: Goal = {
  id: 'goal_trial',
  siteId: SITE.id,
  key: 'trial-started',
  name: 'Trial started',
  type: 'code',
  settings: { event: 'trial_started' },
  count: 'every',
  value: 49,
};

export const SCROLL_GOAL: Goal = {
  id: 'goal_blog_read',
  siteId: SITE.id,
  key: 'blog-read',
  name: 'Read 75% of a blog post',
  type: 'scroll',
  settings: { depth: 75, page: { match: 'starts_with', path: '/blog', ignoreQuery: true } },
  count: 'once',
};

export const GOALS: readonly Goal[] = [CLICK_GOAL, CODE_GOAL, SCROLL_GOAL];

export const COUNTS: readonly ConversionCount[] = [
  { goalId: CLICK_GOAL.id, conversions: 1284 },
  { goalId: SCROLL_GOAL.id, conversions: 3402 },
];

/** The ID the fake Worker gives the first goal the app creates. */
export const CREATED_GOAL_ID = 'goal_created_1';

const IN_USE = {
  status: 409,
  error: {
    code: 'in_use',
    message: 'An experiment measures this goal; change that experiment first',
  },
} as const;

function inputOf(body: unknown): Omit<Goal, 'id' | 'siteId'> {
  return body as Omit<Goal, 'id' | 'siteId'>;
}

/**
 * A stand-in for the Worker's goal routes on the test site that remembers
 * what the app changes. Goals in `inUse` refuse to be deleted, as goals a
 * test measures do.
 */
export function fakeGoals(
  initial: readonly Goal[] = GOALS,
  inUse: readonly string[] = [CLICK_GOAL.id],
): StubRoutes {
  let goals = [...initial];

  function replace(id: string): StubRoute {
    return ({ body }) => {
      const saved: Goal = { ...inputOf(body), id, siteId: SITE.id } as Goal;
      goals = goals.map((goal) => (goal.id === id ? saved : goal));
      return { data: saved };
    };
  }

  function remove(id: string): StubRoute {
    return () => {
      if (inUse.includes(id)) {
        return IN_USE;
      }
      goals = goals.filter((goal) => goal.id !== id);
      return { data: { id, deleted: true } };
    };
  }

  const create: StubRoute = ({ body }) => {
    const input = inputOf(body);
    if (goals.some((goal) => goal.key === input.key)) {
      return {
        status: 409,
        error: { code: 'conflict', message: 'This site already has a goal with that key' },
      };
    }
    const created = { ...input, id: CREATED_GOAL_ID, siteId: SITE.id } as Goal;
    goals = [...goals, created];
    return { status: 201, data: created };
  };

  const ids = [...initial.map((goal) => goal.id), CREATED_GOAL_ID];
  return Object.fromEntries([
    [`GET /api/sites/${SITE.id}/goals`, () => ({ data: goals })],
    [`GET /api/sites/${SITE.id}/conversion-counts`, { data: COUNTS }],
    [`POST /api/sites/${SITE.id}/goals`, create],
    ...ids.flatMap((id) => [
      [`PUT /api/goals/${id}`, replace(id)] as const,
      [`DELETE /api/goals/${id}`, remove(id)] as const,
    ]),
  ]);
}
