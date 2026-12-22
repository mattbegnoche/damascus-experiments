import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearSnapshotMemory,
  getSnapshot,
  refreshSnapshot,
  reloadSnapshot,
} from '../src/manifest-store';
import { call, seedSite } from './helpers';

describe('manifest store', () => {
  beforeEach(() => clearSnapshotMemory());

  it('serves from memory, then KV, then rebuilds from D1', async () => {
    const { siteId } = await seedSite();
    await env.CONFIG.delete(`snapshot:${siteId}`);
    clearSnapshotMemory();
    const built = await getSnapshot(env, siteId);
    expect(built?.domain).toBe('example.com');
    expect(await env.CONFIG.get(`snapshot:${siteId}`)).not.toBeNull();

    await env.DB.prepare("UPDATE sites SET domain = 'changed.example' WHERE id = ?")
      .bind(siteId)
      .run();
    expect((await getSnapshot(env, siteId))?.domain).toBe('example.com');
    clearSnapshotMemory();
    expect((await getSnapshot(env, siteId))?.domain).toBe('example.com');
    expect((await refreshSnapshot(env, siteId))?.domain).toBe('changed.example');
  });

  it('rebuilds a snapshot stored by an older version', async () => {
    const { siteId } = await seedSite();
    await env.CONFIG.put(`snapshot:${siteId}`, JSON.stringify({ version: 0 }));
    clearSnapshotMemory();
    expect((await getSnapshot(env, siteId))?.version).toBe(1);
  });

  it('remembers a missing site without writing to KV', async () => {
    const missing = 'site_missing0000000000';
    expect(await getSnapshot(env, missing)).toBeNull();
    expect(await env.CONFIG.get(`snapshot:${missing}`)).toBeNull();
    await call('GET', `/config/${missing}`, undefined, { token: null });
    expect(await getSnapshot(env, missing)).toBeNull();
  });

  it('expires memory after 30 seconds', async () => {
    const { siteId } = await seedSite();
    const first = await getSnapshot(env, siteId, Date.now());
    await env.CONFIG.put(
      `snapshot:${siteId}`,
      JSON.stringify({ ...first, domain: 'from-kv.example' }),
    );
    expect((await getSnapshot(env, siteId, Date.now() + 31_000))?.domain).toBe('from-kv.example');
  });

  it('reloads from D1 on request, at most every 10 seconds per site, and leaves KV alone', async () => {
    const { siteId } = await seedSite();
    const now = Date.now();
    await getSnapshot(env, siteId, now);
    await setDomain(siteId, 'first.example');
    expect((await reloadSnapshot(env, siteId, now))?.domain).toBe('first.example');
    expect((await getSnapshot(env, siteId, now))?.domain).toBe('first.example');
    expect(await env.CONFIG.get(`snapshot:${siteId}`, 'json')).toMatchObject({
      domain: 'example.com',
    });
    await setDomain(siteId, 'second.example');
    expect(await reloadSnapshot(env, siteId, now + 9_999)).toBeNull();
    expect((await reloadSnapshot(env, siteId, now + 10_000))?.domain).toBe('second.example');
  });

  it('keeps a reloaded snapshot over an older copy that KV still serves', async () => {
    const { siteId } = await seedSite();
    const now = Date.now();
    await getSnapshot(env, siteId, now);
    await setDomain(siteId, 'fresh.example');
    await reloadSnapshot(env, siteId, now + 1_000);
    expect((await getSnapshot(env, siteId, now + 32_000))?.domain).toBe('fresh.example');
  });
});

async function setDomain(siteId: string, domain: string): Promise<void> {
  await env.DB.prepare('UPDATE sites SET domain = ? WHERE id = ?').bind(domain, siteId).run();
}
