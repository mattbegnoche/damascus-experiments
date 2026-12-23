import { describe, expect, it, vi } from 'vitest';

vi.mock('next/headers', () => ({ headers: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

describe('package entries', () => {
  it('exposes the server components from the main entry', async () => {
    const entry = await import('../src/index');
    expect(Object.keys(entry).sort()).toEqual(['DamascusProvider', 'Experiment', 'Variant']);
  });

  it('exposes the proxy from @damascus/next/proxy', async () => {
    const entry = await import('../src/proxy');
    expect(Object.keys(entry)).toEqual(['damascusProxy']);
  });

  it('exposes the hook and the browser calls from @damascus/next/client', async () => {
    const entry = await import('../src/client');
    expect(Object.keys(entry).sort()).toEqual(['consent', 'convert', 'useVariant']);
  });
});
