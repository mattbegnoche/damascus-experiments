import { z } from 'zod';

/**
 * Rule fields from the "Audience & targeting" screen. Behavior fields that need
 * visit history (visited page, triggered conversion) arrive with the targeting
 * editor in a later phase.
 */
export const RULE_FIELDS = [
  'url',
  'path',
  'query',
  'referrer',
  'traffic_source',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'gclid',
  'device',
  'browser',
  'os',
  'language',
  'country',
  'region',
  'hour',
  'weekday',
  'visitor_type',
  'visits',
] as const;

export const RULE_OPS = [
  'is',
  'is_not',
  'contains',
  'not_contains',
  'starts_with',
  'ends_with',
  'any_of',
  'none_of',
  'exists',
  'not_exists',
  'gt',
  'lt',
] as const;

export type RuleField = (typeof RULE_FIELDS)[number];
export type RuleOp = (typeof RULE_OPS)[number];

const LIST_OPS: ReadonlySet<RuleOp> = new Set(['any_of', 'none_of']);
const NUMBER_OPS: ReadonlySet<RuleOp> = new Set(['gt', 'lt']);
const PRESENCE_OPS: ReadonlySet<RuleOp> = new Set(['exists', 'not_exists']);

export const ruleSchema = z
  .object({
    field: z.enum(RULE_FIELDS),
    param: z.string().trim().min(1).max(64).optional(),
    op: z.enum(RULE_OPS),
    value: z
      .union([z.string().max(512), z.number(), z.array(z.string().max(512)).min(1).max(300)])
      .optional(),
  })
  .superRefine((rule, ctx) => {
    if (rule.field === 'query' && !rule.param) {
      ctx.addIssue({ code: 'custom', path: ['param'], message: 'Name the query parameter' });
    }
    if (PRESENCE_OPS.has(rule.op)) {
      if (rule.value !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['value'], message: `${rule.op} takes no value` });
      }
      return;
    }
    if (LIST_OPS.has(rule.op) && !Array.isArray(rule.value)) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: `${rule.op} needs a list` });
    } else if (NUMBER_OPS.has(rule.op) && typeof rule.value !== 'number') {
      ctx.addIssue({ code: 'custom', path: ['value'], message: `${rule.op} needs a number` });
    } else if (
      !LIST_OPS.has(rule.op) &&
      !NUMBER_OPS.has(rule.op) &&
      typeof rule.value !== 'string'
    ) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: `${rule.op} needs text` });
    }
  });

export const audienceSchema = z.object({
  match: z.enum(['all', 'any']),
  rules: z.array(ruleSchema).max(20),
});

export type Rule = z.infer<typeof ruleSchema>;
export type Audience = z.infer<typeof audienceSchema>;
