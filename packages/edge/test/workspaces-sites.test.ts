import { describe, expect, it } from 'vitest';
import type { Site, Workspace } from '../src/db/rows';
import { call, seedSite } from './helpers';

describe('workspaces', () => {
  it('creates, lists, renames and deletes a workspace', async () => {
    const created = await call<Workspace>('POST', '/api/workspaces', { name: '  Personal ' });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ name: 'Personal' });
    expect(created.body.data.id).toMatch(/^ws_/);

    const listed = await call<Workspace[]>('GET', '/api/workspaces');
    expect(listed.body.data.map((workspace) => workspace.id)).toContain(created.body.data.id);
    expect(listed.body.meta?.count).toBe(listed.body.data.length);

    const renamed = await call<Workspace>('PATCH', `/api/workspaces/${created.body.data.id}`, {
      name: 'Renamed',
    });
    expect(renamed.body.data.name).toBe('Renamed');

    expect((await call('DELETE', `/api/workspaces/${created.body.data.id}`)).status).toBe(200);
    expect((await call('GET', `/api/workspaces/${created.body.data.id}`)).status).toBe(404);
  });

  it('explains what is wrong with invalid input', async () => {
    const reply = await call('POST', '/api/workspaces', { name: '', extra: 1 });
    expect(reply.status).toBe(400);
    expect(reply.body.error?.code).toBe('invalid_input');
    expect(reply.body.error?.issues?.length).toBeGreaterThan(0);
  });

  it('rejects a body that is not JSON', async () => {
    const reply = await call('POST', '/api/workspaces');
    expect(reply.status).toBe(400);
    expect(reply.body.error?.code).toBe('invalid_json');
  });

  it('treats malformed and unknown IDs as not found', async () => {
    expect((await call('GET', '/api/workspaces/nope')).status).toBe(404);
    expect((await call('GET', '/api/workspaces/ws_abcdefghijklmnopqrst')).status).toBe(404);
    expect(
      (await call('PATCH', '/api/workspaces/ws_abcdefghijklmnopqrst', { name: 'x' })).status,
    ).toBe(404);
    expect((await call('DELETE', '/api/workspaces/ws_abcdefghijklmnopqrst')).status).toBe(404);
  });
});

describe('sites', () => {
  it('creates a site with privacy defaults and lists it by workspace', async () => {
    const workspace = await call<Workspace>('POST', '/api/workspaces', { name: 'Sites' });
    const created = await call<Site>('POST', '/api/sites', {
      workspaceId: workspace.body.data.id,
      name: 'Portfolio',
      domain: 'Example.com',
      platform: 'astro',
    });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      domain: 'example.com',
      platform: 'astro',
      settings: { consent: 'eu', gpc: true, excludeBots: true },
    });
    const listed = await call<Site[]>('GET', `/api/sites?workspace=${workspace.body.data.id}`);
    expect(listed.body.data.map((site) => site.id)).toEqual([created.body.data.id]);
    expect((await call('GET', '/api/sites?workspace=bad')).status).toBe(400);
    expect((await call<Site[]>('GET', '/api/sites')).body.data.length).toBeGreaterThan(0);
  });

  it('needs an existing workspace', async () => {
    const reply = await call('POST', '/api/sites', {
      workspaceId: 'ws_abcdefghijklmnopqrst',
      name: 'Orphan',
      domain: 'example.com',
      platform: 'astro',
    });
    expect(reply.status).toBe(404);
  });

  it('merges settings changes and keeps the platform fixed', async () => {
    const { siteId } = await seedSite();
    const updated = await call<Site>('PATCH', `/api/sites/${siteId}`, {
      settings: { consent: 'eu' },
      name: 'New',
    });
    expect(updated.body.data).toMatchObject({
      name: 'New',
      settings: { consent: 'eu', gpc: true, excludeBots: true },
    });
    expect((await call('PATCH', `/api/sites/${siteId}`, { platform: 'next' })).status).toBe(400);
    expect((await call<Site>('GET', `/api/sites/${siteId}`)).body.data.name).toBe('New');
  });

  it('deletes a site, and deleting its workspace deletes the rest', async () => {
    const first = await seedSite();
    expect((await call('DELETE', `/api/sites/${first.siteId}`)).status).toBe(200);
    expect((await call('GET', `/api/sites/${first.siteId}`)).status).toBe(404);
    expect((await call('DELETE', `/api/sites/${first.siteId}`)).status).toBe(404);

    const second = await seedSite();
    await call('DELETE', `/api/workspaces/${second.workspaceId}`);
    expect((await call('GET', `/api/sites/${second.siteId}`)).status).toBe(404);
    expect((await call('GET', `/config/${second.siteId}`, undefined, { token: null })).status).toBe(
      404,
    );
  });
});
