import { z } from 'zod';

export const PAGE_MATCHES = ['all', 'exact', 'starts_with', 'contains', 'ends_with'] as const;

/** Which pages an experiment runs on, or which pages a goal listens on. */
export const pageMatchSchema = z.object({
  match: z.enum(PAGE_MATCHES),
  path: z.string().trim().max(512).default('/'),
  ignoreQuery: z.boolean().default(true),
});

export type PageMatch = z.infer<typeof pageMatchSchema>;
