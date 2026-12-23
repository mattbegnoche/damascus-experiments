import { env } from 'cloudflare:workers';
import type { EventBatch } from '@damascus/core';
import { describe, expect, it } from 'vitest';
import {
  call,
  seedExperiment,
  seedGoal,
  seedRunningTest,
  seedSite,
  sendEvents,
  VID,
} from './helpers';

const OTHER_VID = 'Qz8mN2pLkR4tWx6yBv1cDe';
const DAY_MS = 24 * 60 * 60 * 1000;

interface GoalCount {
  readonly goalId: string;
  readonly conversions: number;
}

const conversions = (siteId: string, goals: readonly string[], vid = VID): EventBatch => ({
  s: siteId,
  v: vid,
  e: goals.map((goal) => ({ t: 'c', g: goal })),
});

function daysAgo(days: number): string {
  return new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10);
}

async function counts(siteId: string, query = ''): Promise<GoalCount[]> {
  const reply = await call<GoalCount[]>('GET', `/api/sites/${siteId}/conversion-counts${query}`);
  expect(reply.status).toBe(200);
  return reply.body.data;
}

describe('conversion counts', () => {
  it('counts every conversion for a measured goal, from visitors in the test or not', async () => {
    const { siteId, goalId } = await seedRunningTest();
    // No exposure first: the test's results leave these out, but the goal's count doesn't.
    await sendEvents(conversions(siteId, ['cta']));
    await sendEvents(conversions(siteId, ['cta'], OTHER_VID));
    await sendEvents(conversions(siteId, ['cta']));
    expect(await counts(siteId)).toEqual([{ goalId, conversions: 3 }]);
  });

  it('adds up each goal once per batch', async () => {
    const { siteId } = await seedSite();
    const cta = await seedGoal(siteId);
    const signup = await seedGoal(siteId, {
      key: 'signup',
      name: 'Signup',
      type: 'code',
      settings: { event: 'signup' },
    });
    const experimentId = await seedExperiment(siteId, { secondaryGoals: ['signup'] });
    await call('POST', `/api/experiments/${experimentId}/launch`);
    await sendEvents(conversions(siteId, ['cta', 'signup', 'cta', 'cta']));
    const byGoal = new Map((await counts(siteId)).map((row) => [row.goalId, row.conversions]));
    expect(byGoal.get(cta)).toBe(3);
    expect(byGoal.get(signup)).toBe(1);
  });

  it("ignores goals the site doesn't have, and other sites' goals", async () => {
    const { siteId, goalId } = await seedRunningTest();
    const other = await seedSite('other.example');
    await seedGoal(other.siteId);
    await sendEvents(conversions(siteId, ['nope', 'cta']));
    expect(await counts(siteId)).toEqual([{ goalId, conversions: 1 }]);
    expect(await counts(other.siteId)).toEqual([]);
  });

  it('leaves out goals no running test measures, since browsers only track those', async () => {
    const { siteId } = await seedSite();
    await seedGoal(siteId);
    await sendEvents(conversions(siteId, ['cta']));
    expect(await counts(siteId)).toEqual([]);
  });

  it("doesn't count bots", async () => {
    const { siteId } = await seedRunningTest();
    await sendEvents(conversions(siteId, ['cta']), { 'user-agent': 'Googlebot/2.1' });
    expect(await counts(siteId)).toEqual([]);
  });

  it('counts the last 30 days unless asked for fewer', async () => {
    const { siteId } = await seedSite();
    const goalId = await seedGoal(siteId);
    const insert = env.DB.prepare(
      'INSERT INTO goal_days (goal_id, day, conversions) VALUES (?, ?, ?)',
    );
    await env.DB.batch([
      insert.bind(goalId, daysAgo(0), 1),
      insert.bind(goalId, daysAgo(6), 10),
      insert.bind(goalId, daysAgo(29), 100),
      insert.bind(goalId, daysAgo(30), 1000),
    ]);
    expect(await counts(siteId)).toEqual([{ goalId, conversions: 111 }]);
    expect(await counts(siteId, '?days=7')).toEqual([{ goalId, conversions: 11 }]);
    // Out of range or not a number: the default window.
    expect(await counts(siteId, '?days=0')).toEqual([{ goalId, conversions: 111 }]);
    expect(await counts(siteId, '?days=soon')).toEqual([{ goalId, conversions: 111 }]);
  });

  it('forgets the counts of a deleted goal', async () => {
    const { siteId, experimentId, goalId } = await seedRunningTest();
    await sendEvents(conversions(siteId, ['cta']));
    expect(await counts(siteId)).toEqual([{ goalId, conversions: 1 }]);
    // A goal can be deleted only once no test uses it, so the test goes first.
    await call('POST', `/api/experiments/${experimentId}/pause`);
    await call('POST', `/api/experiments/${experimentId}/archive`);
    await env.DB.prepare('DELETE FROM experiments WHERE id = ?').bind(experimentId).run();
    expect((await call('DELETE', `/api/goals/${goalId}`)).status).toBe(200);
    expect(await counts(siteId)).toEqual([]);
  });

  it('needs the API token', async () => {
    const { siteId } = await seedSite();
    const reply = await call('GET', `/api/sites/${siteId}/conversion-counts`, undefined, {
      token: null,
    });
    expect(reply.status).toBe(401);
  });
});
