/**
 * @damascus/core: assignment, targeting, manifests and statistics. This entry
 * point has no dependencies, so browser bundles stay small; schemas live in
 * `@damascus/core/schema` and server helpers in `@damascus/core/server`.
 */

export type { AssignableExperiment, WeightedVariant } from './assign';
export { assign, BUCKETS, inTraffic, parseForce, pickVariant } from './assign';
export {
  CONSENT_COOKIE,
  CONTROL_KEY,
  DEFAULT_SITE_SETTINGS,
  MANIFEST_VERSION,
  MAX_BATCH_BYTES,
  MAX_CONVERSION_VALUE,
  MAX_EVENT_PATH_LENGTH,
  MAX_EVENTS,
  MAX_MANIFEST_EXPERIMENTS,
  MAX_MANIFEST_GOALS,
  VID_COOKIE,
  VID_MAX_AGE_SECONDS,
} from './constants';
export { murmur3 } from './hash';
export type { IdKind } from './ids';
export { ID_PREFIXES, newId, newVisitorId, randomBase62 } from './ids';
export type { ManifestExperimentSource, ManifestSite } from './manifest';
export { buildManifest, emptyManifest } from './manifest';
export { pageMatches } from './page';
export { KEY_PATTERN, VARIANT_KEY_PATTERN, VID_PATTERN } from './patterns';
export type { RuleContext } from './rules';
export { matches } from './rules';
export type { Audience, Rule, RuleField, RuleOp } from './schema/audience';
export type { Device } from './schema/common';
export type { ConversionEvent, EventBatch, ExposureEvent } from './schema/events';
export type {
  ExperimentInput,
  ExperimentStatus,
  ExperimentType,
  ExperimentUpdate,
  Variant,
} from './schema/experiment';
export type { FindingInput } from './schema/finding';
export type { GoalDefinition, GoalInput, GoalType } from './schema/goal';
export type { Manifest, ManifestExperiment } from './schema/manifest';
export type { PageMatch } from './schema/page';
export type {
  ConsentMode,
  Platform,
  SiteInput,
  SiteSettings,
  SiteUpdate,
  WorkspaceInput,
} from './schema/site';
export type { Analysis, AnalyzeInput, AnalyzeVariant, VariantResult } from './stats/analyze';
export { analyze } from './stats/analyze';
export type { Counts, Interval } from './stats/bayes';
export { chanceToBeatControl, chanceToBeBest, upliftInterval } from './stats/bayes';
export type { SrmResult } from './stats/srm';
export { SRM_P_THRESHOLD, srm } from './stats/srm';
export type {
  DateInput,
  VariantCounts,
  Verdict,
  VerdictInput,
  VerdictStatus,
} from './stats/verdict';
export { LIKELY_CHANCE, MIN_CONVERSIONS, MIN_DAYS, STOP_CHANCE, verdict } from './stats/verdict';
