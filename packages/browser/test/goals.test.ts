import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { goalsForPage, isGoalTarget, whenShown } from '../src/goals';
import { scrollDepth } from '../src/page-timers';
import { goals, setLayout } from './helpers';

describe('goal helpers', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps code goals on every page', () => {
    const all = [goals.code('signup', 'signup'), goals.pageview('pricing', '/pricing')];
    expect(goalsForPage(all, 'https://example.com/').map((goal) => goal.key)).toEqual(['signup']);
  });

  it('matches targets by selector or goal attribute, and never throws on a bad selector', () => {
    document.body.innerHTML = '<section class="hero"><a dx-goal="cta"><b>Go</b></a></section>';
    const inner = document.querySelector('b') as Element;
    expect(isGoalTarget(inner, 'cta')).toBe(true);
    expect(isGoalTarget(inner, 'other')).toBe(false);
    expect(isGoalTarget(inner, 'any', '.hero')).toBe(true);
    expect(isGoalTarget(inner, 'any', ':::')).toBe(false);
  });

  it('gives up on a success message that never shows', () => {
    document.body.innerHTML = '<div style="display:none"></div>';
    const callback = vi.fn();
    whenShown(document.querySelector('div') as Element, callback);
    vi.advanceTimersByTime(15_000);
    (document.querySelector('div') as HTMLElement).style.display = 'block';
    vi.advanceTimersByTime(1_000);
    expect(callback).not.toHaveBeenCalled();
  });

  it('measures scroll depth against the page height', () => {
    setLayout({ scrollHeight: 2000, innerHeight: 1000, scrollY: 499 });
    expect(scrollDepth()).toBe(75);
    setLayout({ scrollHeight: 0 });
    expect(scrollDepth()).toBeGreaterThan(100);
  });
});
