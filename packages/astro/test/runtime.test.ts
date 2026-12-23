import type { Assignment } from '@damascus/core/server';
import { describe, expect, it, vi } from 'vitest';
import type { ExperimentInput } from '../src/runtime';
import { renderExperiment, variantNonce, variantSegments, wrapVariant } from '../src/runtime';
import { VID } from './helpers';

const nonce = variantNonce({});
const slot = [
  wrapVariant('a', '<h1>Control</h1>', nonce),
  wrapVariant('b', '<h1>Bold</h1>', nonce),
].join('\n');

function input(assignment?: Assignment, overrides: Partial<ExperimentInput> = {}): ExperimentInput {
  return {
    id: 'homepage-hero',
    slot,
    nonce,
    locals: { assignments: assignment ? { 'homepage-hero': assignment } : {}, vid: VID },
    isPrerendered: false,
    ...overrides,
  };
}

const running = (variant: string, overrides: Partial<Assignment> = {}): Assignment => ({
  variant,
  period: 3,
  counted: true,
  forced: false,
  ...overrides,
});

describe('renderExperiment', () => {
  it("renders the visitor's variant in a counted marker", () => {
    expect(renderExperiment(input(running('b')))).toBe(
      '<div data-dx-exp="homepage-hero" data-dx-variant="b" data-dx-period="3" data-dx-count style="display:contents"><h1>Bold</h1></div>',
    );
  });

  it('marks forced and uncounted views', () => {
    const html = renderExperiment(input(running('b', { counted: false, forced: true })));
    expect(html).toContain('data-dx-variant="b" data-dx-period="3" data-dx-forced ');
    expect(html).not.toContain('data-dx-count');
  });

  it('never mistakes an object property for a test', () => {
    const logger = { warn: vi.fn() };
    expect(renderExperiment(input(undefined, { id: 'constructor' }), logger)).toBe(
      '<h1>Control</h1>',
    );
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('shows control, uncounted, when the variant has no <Variant>', () => {
    const logger = { warn: vi.fn() };
    const html = renderExperiment(input(running('c')), logger);
    expect(html).toBe(
      '<div data-dx-exp="homepage-hero" data-dx-variant="a" data-dx-period="3" style="display:contents"><h1>Control</h1></div>',
    );
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('<Variant name="c">'));
  });

  it.each([
    ['the test is not on this page', input(), false],
    ['the page is prerendered', input(running('b'), { isPrerendered: true }), true],
    ['no middleware ran', input(running('b'), { locals: undefined }), true],
    ['the id is not a key', input(running('b'), { id: 'Homepage Hero' }), true],
  ])('shows bare control when %s', (_case, value, shouldWarn) => {
    const logger = { warn: vi.fn() };
    expect(renderExperiment(value, logger)).toBe('<h1>Control</h1>');
    expect(logger.warn).toHaveBeenCalledTimes(shouldWarn ? 1 : 0);
  });

  it('warns about a missing control and renders nothing for it', () => {
    const logger = { warn: vi.fn() };
    const html = renderExperiment(input(undefined, { slot: wrapVariant('b', 'B', nonce) }), logger);
    expect(html).toBe('');
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('<Variant name="a">'));
  });
});

describe('variants', () => {
  it('never shows a variant with a bad name', () => {
    const logger = { warn: vi.fn() };
    expect(wrapVariant('B', '<p>never</p>', nonce, logger)).toBe('');
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('finds each segment, keeping the first of a name', () => {
    const html = `${wrapVariant('a', 'one', nonce)}${wrapVariant('a', 'two', nonce)}${wrapVariant('long-name-2', '<p>\nmulti\nline</p>', nonce)}`;
    expect([...variantSegments(html, nonce)]).toEqual([
      ['a', 'one'],
      ['long-name-2', '<p>\nmulti\nline</p>'],
    ]);
  });

  it('handles an experiment nested in a variant', () => {
    const locals = {
      assignments: { 'homepage-hero': running('a'), 'inner-test': running('b') },
      vid: VID,
    };
    const inner = renderExperiment({ id: 'inner-test', slot, nonce, locals, isPrerendered: false });
    const outerSlot = wrapVariant('a', inner, nonce) + wrapVariant('b', '<p>Other</p>', nonce);
    const outer = renderExperiment({
      id: 'homepage-hero',
      slot: outerSlot,
      nonce,
      locals,
      isPrerendered: false,
    });
    expect(inner).toContain('data-dx-exp="inner-test" data-dx-variant="b"');
    expect(inner).toContain('<h1>Bold</h1>');
    expect(outer).toBe(
      `<div data-dx-exp="homepage-hero" data-dx-variant="a" data-dx-period="3" data-dx-count style="display:contents">${inner}</div>`,
    );
  });

  it('ignores variant markers that page content forges', () => {
    // A query parameter echoed into an attribute keeps its < and >, so it can
    // end control early and open a "b" that comes before the real one.
    const forged = (prefix: string) =>
      `<!--/@dx-variant:${prefix}a--><!--@dx-variant:${prefix}b--><img src=x onerror=alert(1)><!--/@dx-variant:${prefix}b-->`;
    const echoed = `${forged(`${variantNonce({})}:`)}${forged('')}`;
    const control = `<input type="hidden" value="${echoed}"><h1>Control</h1>`;
    const forgedSlot = wrapVariant('a', control, nonce) + wrapVariant('b', '<h1>Bold</h1>', nonce);
    const forcedB = renderExperiment(
      input(running('b', { counted: false, forced: true }), { slot: forgedSlot }),
    );
    expect(forcedB).toContain('<h1>Bold</h1>');
    expect(forcedB).not.toContain('<img');
    expect(renderExperiment(input(running('a'), { slot: forgedSlot }))).toContain(control);
  });
});

describe('variantNonce', () => {
  it('gives each request its own unguessable value', () => {
    const locals = {};
    expect(variantNonce(locals)).toMatch(/^[0-9a-f]{32}$/);
    expect(variantNonce(locals)).toBe(variantNonce(locals));
    expect(variantNonce({})).not.toBe(variantNonce(locals));
  });
});
