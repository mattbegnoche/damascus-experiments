import { DEFAULT_SITE_SETTINGS, MANIFEST_VERSION } from './constants';
import type { Audience } from './schema/audience';
import type { ExperimentStatus, Variant } from './schema/experiment';
import type { GoalDefinition } from './schema/goal';
import type { Manifest, ManifestExperiment } from './schema/manifest';
import type { PageMatch } from './schema/page';
import type { SiteSettings } from './schema/site';

export interface ManifestSite {
  readonly id: string;
  readonly settings: SiteSettings;
}

/** The parts of a stored experiment that go into a manifest. */
export interface ManifestExperimentSource {
  readonly key: string;
  readonly status: ExperimentStatus;
  readonly page: PageMatch;
  readonly audience: Audience | null;
  readonly traffic: number;
  readonly variants: readonly Variant[];
  readonly winner: string | null;
  readonly period: number;
  readonly primaryGoal: string;
  readonly secondaryGoals: readonly string[];
}

function isServed(experiment: ManifestExperimentSource): boolean {
  if (experiment.status === 'running' || experiment.status === 'paused') {
    return true;
  }
  return experiment.status === 'completed' && experiment.winner !== null;
}

function toManifestExperiment(experiment: ManifestExperimentSource): ManifestExperiment {
  return {
    key: experiment.key,
    status: experiment.status as ManifestExperiment['status'],
    page: experiment.page,
    ...(experiment.audience && experiment.audience.rules.length > 0
      ? { audience: experiment.audience }
      : {}),
    traffic: experiment.traffic,
    variants: experiment.variants.map(({ key, weight }) => ({ key, weight })),
    ...(experiment.status === 'completed' && experiment.winner
      ? { winner: experiment.winner }
      : {}),
    period: experiment.period,
  };
}

/**
 * The manifest a site's SDKs read. Running tests assign visitors, paused ones
 * show control and decided ones show their winner. Only the goals of running
 * tests are listed, since nothing else is counted.
 */
export function buildManifest(
  site: ManifestSite,
  experiments: readonly ManifestExperimentSource[],
  goals: readonly GoalDefinition[],
  rev: number = Date.now(),
): Manifest {
  const measured = new Set(
    experiments
      .filter((experiment) => experiment.status === 'running')
      .flatMap((experiment) => [experiment.primaryGoal, ...experiment.secondaryGoals]),
  );
  return {
    v: MANIFEST_VERSION,
    site: site.id,
    rev,
    settings: site.settings,
    experiments: experiments.filter(isServed).map(toManifestExperiment),
    goals: goals.filter((goal) => measured.has(goal.key)),
  };
}

/** A manifest with no tests. SDKs fall back to it, so every visitor sees control. */
export function emptyManifest(siteId: string): Manifest {
  return {
    v: MANIFEST_VERSION,
    site: siteId,
    rev: 0,
    settings: DEFAULT_SITE_SETTINGS,
    experiments: [],
    goals: [],
  };
}
