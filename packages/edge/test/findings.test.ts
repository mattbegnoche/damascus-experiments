import { describe, expect, it } from 'vitest';
import { call, count, seedExperiment, seedGoal, seedRunningTest, seedSite } from './helpers';

interface Finding {
  readonly experimentId: string;
  readonly headline: string;
  readonly learned: readonly string[];
  readonly next: readonly string[];
  readonly tags: readonly string[];
  readonly updatedAt: string | null;
}

const WRITE_UP = {
  headline: '  Naming the outcome beat naming the product. ',
  learned: ['Outcome-first wording works in the homepage hero.'],
  next: ['Use outcome-first wording in the pricing page heading'],
  tags: ['Headlines', ' Homepage '],
};

function findingPath(experimentId: string): string {
  return `/api/experiments/${experimentId}/finding`;
}

describe('findings', () => {
  it('starts empty', async () => {
    const { experimentId } = await seedRunningTest();
    const reply = await call<Finding>('GET', findingPath(experimentId));
    expect(reply.status).toBe(200);
    expect(reply.body.data).toEqual({
      experimentId,
      headline: '',
      learned: [],
      next: [],
      tags: [],
      updatedAt: null,
    });
  });

  it('keeps the write-up, trimmed, and replaces it on the next save', async () => {
    const { experimentId } = await seedRunningTest();

    const saved = await call<Finding>('PUT', findingPath(experimentId), WRITE_UP);
    expect(saved.status).toBe(200);
    expect(saved.body.data).toMatchObject({
      experimentId,
      headline: 'Naming the outcome beat naming the product.',
      learned: WRITE_UP.learned,
      next: WRITE_UP.next,
      tags: ['Headlines', 'Homepage'],
    });
    expect(saved.body.data.updatedAt).toEqual(expect.any(String));
    expect((await call<Finding>('GET', findingPath(experimentId))).body.data).toEqual(
      saved.body.data,
    );

    const replaced = await call<Finding>('PUT', findingPath(experimentId), { headline: 'Shorter' });
    expect(replaced.body.data).toMatchObject({ headline: 'Shorter', learned: [], tags: [] });
    expect(
      await count('SELECT COUNT(*) AS n FROM findings WHERE experiment_id = ?', experimentId),
    ).toBe(1);
  });

  it('notes each save in the activity', async () => {
    const { experimentId } = await seedRunningTest();
    await call('PUT', findingPath(experimentId), WRITE_UP);
    expect(
      await count(
        "SELECT COUNT(*) AS n FROM activity WHERE subject = ? AND action = 'finding.updated'",
        experimentId,
      ),
    ).toBe(1);
  });

  it('refuses a write-up it would have to cut or guess at', async () => {
    const { experimentId } = await seedRunningTest();
    for (const body of [
      { headline: 'x'.repeat(201) },
      { learned: [' '] },
      { tags: Array.from({ length: 13 }, (_, index) => `tag-${index}`) },
      { headline: 'Fine', extra: true },
    ]) {
      const reply = await call('PUT', findingPath(experimentId), body);
      expect(reply.status).toBe(400);
    }
    expect(
      await count('SELECT COUNT(*) AS n FROM findings WHERE experiment_id = ?', experimentId),
    ).toBe(0);
  });

  it("answers 404 for an experiment that doesn't exist", async () => {
    const reply = await call('GET', findingPath('exp_doesnotexist000000'));
    expect(reply.status).toBe(404);
  });

  it("lists a site's findings and no other site's", async () => {
    const { siteId } = await seedSite();
    await seedGoal(siteId);
    const hero = await seedExperiment(siteId);
    const nav = await seedExperiment(siteId, { key: 'nav-button', name: 'Nav button' });
    await seedExperiment(siteId, { key: 'no-write-up', name: 'No write-up' });
    const other = await seedRunningTest();
    await call('PUT', findingPath(hero), WRITE_UP);
    await call('PUT', findingPath(nav), { headline: 'Buttons', tags: ['Navigation'] });
    await call('PUT', findingPath(other.experimentId), { headline: 'Elsewhere' });

    const reply = await call<Finding[]>('GET', `/api/sites/${siteId}/findings`);
    expect(reply.status).toBe(200);
    expect(reply.body.data.map((finding) => finding.experimentId).sort()).toEqual(
      [hero, nav].sort(),
    );
  });

  it('goes when its draft is deleted', async () => {
    const { siteId } = await seedSite();
    await seedGoal(siteId);
    const draft = await seedExperiment(siteId);
    await call('PUT', findingPath(draft), WRITE_UP);
    await call('DELETE', `/api/experiments/${draft}`);
    expect(await count('SELECT COUNT(*) AS n FROM findings WHERE experiment_id = ?', draft)).toBe(
      0,
    );
  });

  it('needs the API token', async () => {
    const { experimentId } = await seedRunningTest();
    const reply = await call('GET', findingPath(experimentId), undefined, { token: null });
    expect(reply.status).toBe(401);
  });
});
