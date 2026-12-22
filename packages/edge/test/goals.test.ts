import { describe, expect, it } from 'vitest';
import type { Goal } from '../src/db/rows';
import { call, fillGoals, seedExperiment, seedGoal, seedSite } from './helpers';

describe('goals', () => {
  it('creates, lists, replaces and deletes a goal', async () => {
    const { siteId } = await seedSite();
    const created = await call<Goal>('POST', `/api/sites/${siteId}/goals`, {
      key: 'view-all-works',
      name: 'View all works',
      type: 'click',
      settings: {},
    });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ key: 'view-all-works', count: 'once', siteId });

    const listed = await call<Goal[]>('GET', `/api/sites/${siteId}/goals`);
    expect(listed.body.data).toHaveLength(1);

    const replaced = await call<Goal>('PUT', `/api/goals/${created.body.data.id}`, {
      key: 'view-all-works',
      name: 'Trial started',
      type: 'code',
      count: 'every',
      value: 49,
      settings: { event: 'trial_started' },
    });
    expect(replaced.body.data).toMatchObject({ type: 'code', count: 'every', value: 49 });
    expect((await call<Goal>('GET', `/api/goals/${created.body.data.id}`)).body.data.name).toBe(
      'Trial started',
    );

    expect((await call('DELETE', `/api/goals/${created.body.data.id}`)).status).toBe(200);
    expect((await call('GET', `/api/goals/${created.body.data.id}`)).status).toBe(404);
  });

  it('refuses a second goal with the same key on a site', async () => {
    const { siteId } = await seedSite();
    await seedGoal(siteId);
    const duplicate = await call('POST', `/api/sites/${siteId}/goals`, {
      key: 'cta',
      name: 'Again',
      type: 'click',
      settings: {},
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error?.code).toBe('conflict');
  });

  it('keeps a goal that an experiment measures', async () => {
    const { siteId } = await seedSite();
    const goalId = await seedGoal(siteId);
    const secondaryId = await seedGoal(siteId, {
      key: 'scroll',
      type: 'scroll',
      settings: { depth: 75 },
    });
    await seedExperiment(siteId, { secondaryGoals: ['scroll'] });
    expect((await call('DELETE', `/api/goals/${goalId}`)).status).toBe(409);
    expect((await call('DELETE', `/api/goals/${secondaryId}`)).status).toBe(409);
  });

  it('needs an existing site', async () => {
    expect((await call('GET', '/api/sites/site_abcdefghijklmnopqrst/goals')).status).toBe(404);
  });

  it('refuses a goal past the 200 a site can have', async () => {
    const { siteId } = await seedSite();
    await fillGoals(siteId, 200);
    const reply = await call('POST', `/api/sites/${siteId}/goals`, {
      key: 'one-more',
      name: 'One more',
      type: 'click',
      settings: {},
    });
    expect(reply.status).toBe(409);
    expect(reply.body.error?.code).toBe('limit_reached');
  });
});
