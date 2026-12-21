import { z } from 'zod';
import { MAX_CONVERSION_VALUE } from '../constants';
import { keySchema, nameSchema } from './common';
import { pageMatchSchema } from './page';

/** The six conversion types from the "Conversion types" screen. */
export const GOAL_TYPES = ['click', 'submit', 'pageview', 'scroll', 'time', 'code'] as const;
export type GoalType = (typeof GOAL_TYPES)[number];

export const SCROLL_DEPTHS = [25, 50, 75, 90, 100] as const;
export const GOAL_COUNTS = ['once', 'every'] as const;
export const EVENT_NAME_PATTERN = /^[A-Za-z0-9_.:-]{1,64}$/;
const MAX_TIME_ON_PAGE_SECONDS = 3_600;

const ALL_PAGES = { match: 'all', path: '/', ignoreQuery: true } as const;
const pagesSchema = pageMatchSchema.default(ALL_PAGES);
const selectorSchema = z.string().trim().min(1).max(500);

/** A click on an element matching `selector`, or with `data-dx-goal`/`dx-goal` set to the goal key. */
const clickSettings = z.object({ selector: selectorSchema.optional(), page: pagesSchema });

/** A form submission; `successOnly` waits for Webflow's success message. */
const submitSettings = z.object({
  selector: selectorSchema.optional(),
  successOnly: z.boolean().default(true),
  page: pagesSchema,
});

const pageviewSettings = z.object({ page: pageMatchSchema });

/** Scroll depth, measured against the full page height. */
const scrollSettings = z.object({ depth: z.literal(SCROLL_DEPTHS), page: pagesSchema });

const timeSettings = z.object({
  seconds: z.number().int().min(1).max(MAX_TIME_ON_PAGE_SECONDS),
  activeOnly: z.boolean().default(true),
  page: pagesSchema,
});

/** Fired by `convert(event, { value })` in the site's own code. */
const codeSettings = z.object({
  event: z.string().regex(EVENT_NAME_PATTERN, 'Use letters, digits, _ . : or -'),
});

const common = {
  key: keySchema,
  name: nameSchema,
  count: z.enum(GOAL_COUNTS).default('once'),
  value: z.number().min(0).max(MAX_CONVERSION_VALUE).optional(),
};

const byType = {
  click: { type: z.literal('click'), settings: clickSettings },
  submit: { type: z.literal('submit'), settings: submitSettings },
  pageview: { type: z.literal('pageview'), settings: pageviewSettings },
  scroll: { type: z.literal('scroll'), settings: scrollSettings },
  time: { type: z.literal('time'), settings: timeSettings },
  code: { type: z.literal('code'), settings: codeSettings },
};

/** A goal as the manifest carries it. Unknown fields are dropped, so older SDKs keep working. */
export const goalDefinitionSchema = z.discriminatedUnion('type', [
  z.object({ ...common, ...byType.click }),
  z.object({ ...common, ...byType.submit }),
  z.object({ ...common, ...byType.pageview }),
  z.object({ ...common, ...byType.scroll }),
  z.object({ ...common, ...byType.time }),
  z.object({ ...common, ...byType.code }),
]);

/** A goal as the API accepts it. Unknown fields are an error, so typos don't pass silently. */
export const goalInputSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...common, ...byType.click }),
  z.strictObject({ ...common, ...byType.submit }),
  z.strictObject({ ...common, ...byType.pageview }),
  z.strictObject({ ...common, ...byType.scroll }),
  z.strictObject({ ...common, ...byType.time }),
  z.strictObject({ ...common, ...byType.code }),
]);

export type GoalDefinition = z.infer<typeof goalDefinitionSchema>;
export type GoalInput = z.infer<typeof goalInputSchema>;
