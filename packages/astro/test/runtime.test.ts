import type { Assignment } from '@damascus/core/server';
import { describe, expect, it, vi } from 'vitest';
import type { ExperimentInput } from '../src/runtime';
import { renderExperiment, variantSegments, wrapVariant } from '../src/runtime';
import { VID } from './helpers';

const slot = [wrapVariant('a', '<h1>Control</h1>'), wrapVariant('b', '<h1>Bold</h1>')].join('\n');

function input(assignment?: Assignment, overrides: Partial<ExperimentInput> = {}): ExperimentInput {
  return {
    id: 'homepage-hero',
    slot,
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
    const html = renderExperiment(input(undefined, { slot: wrapVariant('b', 'B') }), logger);
    expect(html).toBe('');
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('<Variant name="a">'));
  });
});

describe('variants', () => {
  it('never shows a variant with a bad name', () => {
    const logger = { warn: vi.fn() };
    expect(wrapVariant('B', '<p>never</p>', logger)).toBe('');
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('finds each segment, keeping the first of a name', () => {
    const html = `${wrapVariant('a', 'one')}${wrapVariant('a', 'two')}${wrapVariant('long-name-2', '<p>\nmulti\nline</p>')}`;
    expect([...variantSegments(html)]).toEqual([
      ['a', 'one'],
      ['long-name-2', '<p>\nmulti\nline</p>'],
    ]);
  });

  it('handles an experiment nested in a variant', () => {
    const locals = {
      assignments: { 'homepage-hero': running('a'), 'inner-test': running('b') },
      vid: VID,
    };
    const inner = renderExperiment({ id: 'inner-test', slot, locals, isPrerendered: false });
    const outerSlot = wrapVariant('a', inner) + wrapVariant('b', '<p>Other</p>');
    const outer = renderExperiment({
      id: 'homepage-hero',
      slot: outerSlot,
      locals,
      isPrerendered: false,
    });
    expect(inner).toContain('data-dx-exp="inner-test" data-dx-variant="b"');
    expect(inner).toContain('<h1>Bold</h1>');
    expect(outer).toBe(
      `<div data-dx-exp="homepage-hero" data-dx-variant="a" data-dx-period="3" data-dx-count style="display:contents">${inner}</div>`,
    );
  });
});
