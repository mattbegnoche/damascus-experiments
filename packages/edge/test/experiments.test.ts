import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { deleteDraft, getExperiment, saveExperiment } from '../src/db/experiments';
import type { PresentedExperiment } from '../src/routes/api/present';
import { call, count, fillExperiments, seedExperiment, seedGoal, seedSite } from './helpers';

async function draft(overrides: Record<string, unknown> = {}) {
  const { siteId } = await seedSite();
  await seedGoal(siteId);
  await seedGoal(siteId, { key: 'scroll', type: 'scroll', settings: { depth: 75 } });
  const experimentId = await seedExperiment(siteId, overrides);
  return { siteId, experimentId };
}

const act = (id: string, action: string, body?: unknown) =>
  call<PresentedExperiment>('POST', `/api/experiments/${id}/${action}`, body);

describe('experiments', () => {
  it('creates a draft that shows its goals by key', async () => {
    const { siteId, experimentId } = await draft({ secondaryGoals: ['scroll'] });
    const reply = await call<PresentedExperiment>('GET', `/api/experiments/${experimentId}`);
    expect(reply.body.data).toMatchObject({
      siteId,
      key: 'homepage-hero',
      status: 'draft',
      type: 'ab',
      traffic: 100,
      period: 1,
      primaryGoal: 'cta',
      secondaryGoals: ['scroll'],
      audience: null,
    });
  });

  it('needs goals that exist on the site', async () => {
    const { siteId } = await seedSite();
    const reply = await call('POST', `/api/sites/${siteId}/experiments`, {
      key: 'x',
      name: 'X',
      page: { match: 'all' },
      variants: [
        { key: 'a', name: 'A', weight: 50 },
        { key: 'b', name: 'B', weight: 50 },
      ],
      primaryGoal: 'missing',
      secondaryGoals: ['also-missing'],
    });
    expect(reply.status).toBe(400);
    expect(reply.body.error?.issues?.map((issue) => issue.path)).toEqual([
      'primaryGoal',
      'secondaryGoals.0',
    ]);
  });

  it('refuses a second experiment with the same key', async () => {
    const { siteId } = await draft();
    const again = await call('POST', `/api/sites/${siteId}/experiments`, {
      key: 'homepage-hero',
      name: 'Again',
      page: { match: 'all' },
      variants: [
        { key: 'a', name: 'A', weight: 50 },
        { key: 'b', name: 'B', weight: 50 },
      ],
      primaryGoal: 'cta',
    });
    expect(again.status).toBe(409);
  });

  it('lists experiments, optionally by status', async () => {
    const { siteId, experimentId } = await draft();
    expect(
      (await call<PresentedExperiment[]>('GET', `/api/sites/${siteId}/experiments`)).body.data,
    ).toHaveLength(1);
    await act(experimentId, 'launch');
    const running = await call<PresentedExperiment[]>(
      'GET',
      `/api/sites/${siteId}/experiments?status=running`,
    );
    expect(running.body.data.map((item) => item.id)).toEqual([experimentId]);
    expect((await call('GET', `/api/sites/${siteId}/experiments?status=bogus`)).status).toBe(400);
  });

  it('runs through launch, pause, resume and a declared winner', async () => {
    const { experimentId } = await draft();
    const launched = await act(experimentId, 'launch');
    expect(launched.body.data).toMatchObject({ status: 'running', period: 1 });
    expect(launched.body.data.periodStartedAt).not.toBeNull();
    expect((await act(experimentId, 'pause')).body.data.status).toBe('paused');
    expect((await act(experimentId, 'resume')).body.data.status).toBe('running');
    expect((await act(experimentId, 'winner', { variant: 'z' })).status).toBe(400);
    const decided = await act(experimentId, 'winner', { variant: 'b' });
    expect(decided.body.data).toMatchObject({ status: 'completed', winner: 'b' });
    expect(decided.body.data.endedAt).not.toBeNull();
    expect((await act(experimentId, 'archive')).body.data.status).toBe('archived');
  });

  it('refuses actions the status does not allow', async () => {
    const { experimentId } = await draft();
    const reply = await act(experimentId, 'pause');
    expect(reply.status).toBe(409);
    expect(reply.body.error?.code).toBe('invalid_status');
    expect((await act(experimentId, 'explode')).status).toBe(404);
  });

  it('deletes drafts only', async () => {
    const first = await draft();
    expect((await call('DELETE', `/api/experiments/${first.experimentId}`)).status).toBe(200);
    expect((await call('GET', `/api/experiments/${first.experimentId}`)).status).toBe(404);
    const second = await draft();
    await act(second.experimentId, 'launch');
    expect((await call('DELETE', `/api/experiments/${second.experimentId}`)).status).toBe(409);
  });

  it('refuses a change saved from an outdated copy, and logs nothing for it', async () => {
    const { experimentId } = await draft();
    const current = await getExperiment(env.DB, experimentId);
    if (!current) {
      throw new Error('The draft should exist');
    }
    const outdated = { ...current, updatedAt: '2020-01-01T00:00:00.000Z' };
    const logged = () =>
      count('SELECT COUNT(*) AS n FROM activity WHERE subject = ?', experimentId);
    const before = await logged();
    await expect(
      saveExperiment(
        env.DB,
        outdated,
        { name: 'Lost update' },
        { action: 'experiment.updated' },
        new Date().toISOString(),
      ),
    ).rejects.toMatchObject({ status: 409, code: 'conflict' });
    expect(await logged()).toBe(before);
    const reply = await call<PresentedExperiment>('GET', `/api/experiments/${experimentId}`);
    expect(reply.body.data.name).toBe('Homepage hero');
  });

  it('deletes nothing, and logs nothing, for a draft launched in the meantime', async () => {
    const { experimentId } = await draft();
    const asDraft = await getExperiment(env.DB, experimentId);
    if (!asDraft) {
      throw new Error('The draft should exist');
    }
    await act(experimentId, 'launch');
    expect(await deleteDraft(env.DB, asDraft, new Date().toISOString())).toBe(false);
    expect((await call('GET', `/api/experiments/${experimentId}`)).status).toBe(200);
    expect(
      await count(
        "SELECT COUNT(*) AS n FROM activity WHERE subject = ? AND action = 'experiment.deleted'",
        experimentId,
      ),
    ).toBe(0);
  });

  it('refuses to launch a test past the 100 a site can serve at once', async () => {
    const { siteId, experimentId } = await draft();
    await fillExperiments(siteId, 'running', 100);
    const reply = await act(experimentId, 'launch');
    expect(reply.status).toBe(409);
    expect(reply.body.error?.code).toBe('limit_reached');
  });

  it('starts a new period when the split of a running test changes, not for a rename', async () => {
    const { experimentId } = await draft();
    await act(experimentId, 'launch');
    const renamed = await call<PresentedExperiment>('PATCH', `/api/experiments/${experimentId}`, {
      name: 'Renamed',
    });
    expect(renamed.body.data).toMatchObject({ name: 'Renamed', period: 1 });
    const resplit = await call<PresentedExperiment>('PATCH', `/api/experiments/${experimentId}`, {
      variants: [
        { key: 'a', name: 'Control', weight: 80 },
        { key: 'b', name: 'Variant B', weight: 20 },
      ],
    });
    expect(resplit.body.data.period).toBe(2);
    const regoaled = await call<PresentedExperiment>('PATCH', `/api/experiments/${experimentId}`, {
      primaryGoal: 'scroll',
    });
    expect(regoaled.body.data).toMatchObject({ period: 3, primaryGoal: 'scroll' });
  });

  it('lets a draft change anything and a finished test change only its name', async () => {
    const { experimentId } = await draft();
    const edited = await call<PresentedExperiment>('PATCH', `/api/experiments/${experimentId}`, {
      traffic: 40,
      hypothesis: 'Shorter copy wins',
      audience: { match: 'all', rules: [{ field: 'device', op: 'is', value: 'mobile' }] },
    });
    expect(edited.body.data).toMatchObject({
      traffic: 40,
      period: 1,
      hypothesis: 'Shorter copy wins',
    });
    await act(experimentId, 'launch');
    await act(experimentId, 'winner', { variant: 'a' });
    expect((await call('PATCH', `/api/experiments/${experimentId}`, { traffic: 100 })).status).toBe(
      409,
    );
    expect((await call('PATCH', `/api/experiments/${experimentId}`, { name: 'Done' })).status).toBe(
      200,
    );
  });

  it('records changes in the site activity log', async () => {
    const { siteId, experimentId } = await draft();
    await act(experimentId, 'launch');
    const activity = await call<Array<{ action: string }>>(
      'GET',
      `/api/sites/${siteId}/activity?limit=5`,
    );
    expect(activity.body.data[0]?.action).toBe('experiment.launched');
    expect(activity.body.data.map((entry) => entry.action)).toContain('experiment.created');
  });
});
