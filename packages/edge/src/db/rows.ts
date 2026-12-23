import type {
  Audience,
  ExperimentStatus,
  ExperimentType,
  GoalDefinition,
  PageMatch,
  Platform,
  SiteSettings,
  Variant,
} from '@damascus/core';

/** Raw D1 rows, then the shapes the API returns. JSON columns were validated on write. */

export interface WorkspaceRow {
  readonly id: string;
  readonly name: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface Workspace {
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export function toWorkspace(row: WorkspaceRow): Workspace {
  return { id: row.id, name: row.name, createdAt: row.created_at, updatedAt: row.updated_at };
}

export interface SiteRow {
  readonly id: string;
  readonly workspace_id: string;
  readonly name: string;
  readonly domain: string;
  readonly platform: string;
  readonly settings: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface Site {
  readonly id: string;
  readonly workspaceId: string;
  readonly name: string;
  readonly domain: string;
  readonly platform: Platform;
  readonly settings: SiteSettings;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export function toSite(row: SiteRow): Site {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    domain: row.domain,
    platform: row.platform as Platform,
    settings: JSON.parse(row.settings) as SiteSettings,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface GoalRow {
  readonly id: string;
  readonly site_id: string;
  readonly key: string;
  readonly name: string;
  readonly type: string;
  readonly settings: string;
  readonly count: string;
  readonly value: number | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export type Goal = GoalDefinition & {
  readonly id: string;
  readonly siteId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export function toGoal(row: GoalRow): Goal {
  return {
    id: row.id,
    siteId: row.site_id,
    key: row.key,
    name: row.name,
    type: row.type,
    settings: JSON.parse(row.settings),
    count: row.count,
    ...(row.value === null ? {} : { value: row.value }),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  } as Goal;
}

export interface ExperimentRow {
  readonly id: string;
  readonly site_id: string;
  readonly key: string;
  readonly name: string;
  readonly hypothesis: string | null;
  readonly type: string;
  readonly status: string;
  readonly page: string;
  readonly audience: string | null;
  readonly traffic: number;
  readonly variants: string;
  readonly primary_goal_id: string;
  readonly secondary_goal_ids: string;
  readonly winner: string | null;
  readonly period: number;
  readonly period_started_at: string | null;
  readonly started_at: string | null;
  readonly ended_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface Experiment {
  readonly id: string;
  readonly siteId: string;
  readonly key: string;
  readonly name: string;
  readonly hypothesis: string | null;
  readonly type: ExperimentType;
  readonly status: ExperimentStatus;
  readonly page: PageMatch;
  readonly audience: Audience | null;
  readonly traffic: number;
  readonly variants: readonly Variant[];
  readonly primaryGoalId: string;
  readonly secondaryGoalIds: readonly string[];
  readonly winner: string | null;
  readonly period: number;
  readonly periodStartedAt: string | null;
  readonly startedAt: string | null;
  readonly endedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export function toExperiment(row: ExperimentRow): Experiment {
  return {
    id: row.id,
    siteId: row.site_id,
    key: row.key,
    name: row.name,
    hypothesis: row.hypothesis,
    type: row.type as ExperimentType,
    status: row.status as ExperimentStatus,
    page: JSON.parse(row.page) as PageMatch,
    audience: row.audience ? (JSON.parse(row.audience) as Audience) : null,
    traffic: row.traffic,
    variants: JSON.parse(row.variants) as Variant[],
    primaryGoalId: row.primary_goal_id,
    secondaryGoalIds: JSON.parse(row.secondary_goal_ids) as string[],
    winner: row.winner,
    period: row.period,
    periodStartedAt: row.period_started_at,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
