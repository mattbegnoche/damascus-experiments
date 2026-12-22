import { describe, expect, it, vi } from 'vitest';
import type { Manifest } from '../../src/schema/manifest';
import { createManifestClient } from '../../src/server/manifest-client';

const SITE = 'site_abcdefghijklmnopqrst';

const manifest = (rev: number): Manifest => ({
  v: 1,
  site: SITE,
  rev,
  settings: { consent: 'eu', gpc: true, excludeBots: true },
  experiments: [],
  goals: [],
});

const respond = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

type Respond = (init?: RequestInit) => Promise<Response>;

/** A Worker that never answers, so only the client's timeout ends the request. */
const hang: Respond = (init) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
  });

function setup(responses: Respond[], options: { readonly timeoutMs?: number } = {}) {
  let clock = 1_000_000;
  const calls: string[] = [];
  const errors: unknown[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push(String(input));
    const next = responses.shift();
    if (!next) {
      throw new Error('no more responses');
    }
    return next(init);
  });
  const client = createManifestClient({
    site: SITE,
    endpoint: 'https://ab.example.com/',
    fetch: fetchMock as unknown as typeof fetch,
    now: () => clock,
    logger: { warn: (_message, detail) => errors.push(detail) },
    ...options,
  });
  return { client, calls, errors, advance: (ms: number) => (clock += ms) };
}

describe('createManifestClient', () => {
  it('fetches the manifest once and serves it from memory for 30 seconds', async () => {
    const { client, calls, advance } = setup([async () => respond(manifest(1))]);
    expect((await client.get()).rev).toBe(1);
    advance(29_000);
    expect((await client.get()).rev).toBe(1);
    expect(calls).toEqual([`https://ab.example.com/config/${SITE}`]);
  });

  // Serverless platforms freeze a function as soon as it responds, so a refresh
  // left running in the background never finishes there.
  it('waits for a fresh copy once the cached one is more than 30 seconds old', async () => {
    const { client, calls, advance } = setup([
      async () => respond(manifest(1)),
      async () => respond(manifest(2)),
    ]);
    await client.get();
    advance(31_000);
    expect((await client.get()).rev).toBe(2);
    expect(calls).toHaveLength(2);
  });

  it('shares one refresh between callers that find the copy stale', async () => {
    const { client, calls, advance } = setup([
      async () => respond(manifest(1)),
      async () => respond(manifest(2)),
    ]);
    await client.get();
    advance(31_000);
    const [first, second] = await Promise.all([client.get(), client.get()]);
    expect([first.rev, second.rev]).toEqual([2, 2]);
    expect(calls).toHaveLength(2);
  });

  it('shares one request between concurrent callers', async () => {
    const { client, calls } = setup([async () => respond(manifest(1))]);
    const [first, second] = await Promise.all([client.get(), client.get()]);
    expect(first).toBe(second);
    expect(calls).toHaveLength(1);
  });

  it('falls back to an empty manifest when the Worker sends something invalid', async () => {
    const { client, errors } = setup([async () => respond({ v: 99 })]);
    const result = await client.get();
    expect(result.experiments).toEqual([]);
    expect(result.site).toBe(SITE);
    expect(errors).toHaveLength(1);
  });

  it('falls back to an empty manifest on an error status', async () => {
    const { client } = setup([async () => respond({ ok: false }, 500)]);
    expect((await client.get()).experiments).toEqual([]);
  });

  it('keeps the last good copy when a refresh fails', async () => {
    const { client, advance, errors } = setup([
      async () => respond(manifest(1)),
      async () => {
        throw new Error('network down');
      },
    ]);
    await client.get();
    advance(31_000);
    expect((await client.get()).rev).toBe(1);
    expect(errors).toHaveLength(1);
  });

  it('keeps the last good copy when a refresh is slow', async () => {
    const { client, advance, errors } = setup([async () => respond(manifest(1)), hang], {
      timeoutMs: 20,
    });
    await client.get();
    advance(31_000);
    expect((await client.get()).rev).toBe(1);
    expect(errors).toHaveLength(1);
  });

  it('serves the last good copy without asking again until a retry is due', async () => {
    const { client, calls, advance } = setup([
      async () => respond(manifest(1)),
      async () => {
        throw new Error('network down');
      },
      async () => respond(manifest(2)),
    ]);
    await client.get();
    advance(31_000);
    await client.get();
    advance(1_000);
    expect((await client.get()).rev).toBe(1);
    expect(calls).toHaveLength(2);
    advance(5_000);
    expect((await client.get()).rev).toBe(2);
    expect(calls).toHaveLength(3);
  });

  it('waits a few seconds before retrying after a failure', async () => {
    const { client, calls, advance } = setup([
      async () => {
        throw new Error('network down');
      },
      async () => respond(manifest(3)),
    ]);
    await client.get();
    await client.get();
    expect(calls).toHaveLength(1);
    advance(6_000);
    expect((await client.get()).rev).toBe(3);
  });

  it('gives up on a slow Worker', async () => {
    const { client } = setup([hang], { timeoutMs: 20 });
    expect((await client.get()).experiments).toEqual([]);
  });

  it('refuses an endpoint that is not http or https', () => {
    expect(() => createManifestClient({ site: SITE, endpoint: 'ftp://ab.example.com' })).toThrow(
      /endpoint/,
    );
    expect(() =>
      createManifestClient({ site: 'nope', endpoint: 'https://ab.example.com' }),
    ).toThrow(/site/);
  });
});
