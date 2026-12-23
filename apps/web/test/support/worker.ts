import type { Experiment } from '../../src/api/schemas';
import type { StubRoute, StubRoutes } from './api';
import { SITE } from './fixtures';

type Action = 'launch' | 'pause' | 'resume' | 'winner' | 'archive';

type Changes = (current: Experiment, body: unknown, now: string) => Partial<Experiment>;

function winnerOf(body: unknown): string | null {
  return typeof body === 'object' && body !== null && 'variant' in body
    ? String(body.variant)
    : null;
}

/** What each status action stores, as the Worker's lifecycle does. */
const CHANGES: Readonly<Record<Action, Changes>> = {
  launch: (_current, _body, now) => ({ status: 'running', periodStartedAt: now, startedAt: now }),
  pause: () => ({ status: 'paused' }),
  resume: () => ({ status: 'running' }),
  winner: (_current, body, now) => ({ status: 'completed', winner: winnerOf(body), endedAt: now }),
  archive: (current, _body, now) => ({ status: 'archived', endedAt: current.endedAt ?? now }),
};

const ACTIONS = Object.keys(CHANGES) as Action[];

/**
 * A stand-in for the Worker's experiment routes on the test site that
 * remembers what the app changes, so a refetch sees it. It doesn't check
 * which status allows what; the Worker's own tests do.
 */
export function fakeWorker(initial: readonly Experiment[], now: string): StubRoutes {
  let experiments = [...initial];

  function save(id: string, action: Action): StubRoute {
    return ({ body }) => {
      const current = experiments.find((experiment) => experiment.id === id);
      if (!current) {
        return { status: 404, error: { code: 'not_found', message: 'Experiment not found' } };
      }
      const saved = { ...current, ...CHANGES[action](current, body, now), updatedAt: now };
      experiments = experiments.map((experiment) => (experiment.id === id ? saved : experiment));
      return { data: saved };
    };
  }

  function remove(id: string): StubRoute {
    return () => {
      experiments = experiments.filter((experiment) => experiment.id !== id);
      return { data: { id, deleted: true } };
    };
  }

  const perExperiment = initial.flatMap(({ id }) => [
    ...ACTIONS.map(
      (action) => [`POST /api/experiments/${id}/${action}`, save(id, action)] as const,
    ),
    [`DELETE /api/experiments/${id}`, remove(id)] as const,
  ]);
  return Object.fromEntries([
    [`GET /api/sites/${SITE.id}/experiments`, () => ({ data: experiments })],
    ...perExperiment,
  ]);
}
