import type { Experiment } from '../../src/api/schemas';
import type { StubRequest, StubRoutes } from './api';
import { SITE } from './fixtures';
import { goalResult, results } from './results';

export const CREATED_ID = 'exp_created_1';

interface CreatedBody {
  readonly key: string;
  readonly name: string;
  readonly hypothesis?: string;
  readonly page: Experiment['page'];
  readonly variants: Experiment['variants'];
  readonly primaryGoal: string;
  readonly secondaryGoals: readonly string[];
  readonly audience: unknown;
  readonly traffic: number;
}

function isCreatedBody(body: unknown): body is CreatedBody {
  return typeof body === 'object' && body !== null && 'key' in body && 'variants' in body;
}

/**
 * A stand-in for the Worker's routes that create a test on the test site and
 * launch it, remembering what the app saved so the list and the test's page
 * see it. Validation is the Worker's own tests' job.
 */
export function fakeCreation(initial: readonly Experiment[], now: string): StubRoutes {
  let experiments = [...initial];

  function create({ body }: StubRequest) {
    if (!isCreatedBody(body)) {
      return { status: 400, error: { code: 'invalid_input', message: 'Not an experiment' } };
    }
    const created: Experiment = {
      id: CREATED_ID,
      siteId: SITE.id,
      key: body.key,
      name: body.name.trim(),
      hypothesis: body.hypothesis ?? null,
      status: 'draft',
      page: body.page,
      audience: body.audience,
      traffic: body.traffic,
      variants: body.variants,
      primaryGoal: body.primaryGoal,
      secondaryGoals: [...body.secondaryGoals],
      winner: null,
      period: 1,
      periodStartedAt: null,
      startedAt: null,
      endedAt: null,
      updatedAt: now,
    };
    experiments = [...experiments, created];
    return { status: 201, data: created };
  }

  function launch() {
    const current = experiments.find((experiment) => experiment.id === CREATED_ID);
    if (!current) {
      return { status: 404, error: { code: 'not_found', message: 'Experiment not found' } };
    }
    const launched: Experiment = {
      ...current,
      status: 'running',
      periodStartedAt: now,
      startedAt: now,
      updatedAt: now,
    };
    experiments = experiments.map((experiment) =>
      experiment.id === CREATED_ID ? launched : experiment,
    );
    return { data: launched };
  }

  return {
    [`GET /api/sites/${SITE.id}/experiments`]: () => ({ data: experiments }),
    [`POST /api/sites/${SITE.id}/experiments`]: create,
    [`POST /api/experiments/${CREATED_ID}/launch`]: launch,
    [`GET /api/experiments/${CREATED_ID}/results`]: {
      data: results(CREATED_ID, [
        goalResult({ key: 'view-all-works', name: 'View All Click', isPrimary: true }),
      ]),
    },
  };
}
