import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge, type ExperimentBadgeStatus, ExperimentStatusBadge } from '../src';

function badgeWithText(text: string): HTMLElement {
  const badge = screen.getByText(text, { exact: false }).closest('.dx-badge');
  if (!(badge instanceof HTMLElement)) {
    throw new Error(`No badge contains "${text}"`);
  }
  return badge;
}

describe('Badge', () => {
  it('is a neutral tag without a dot by default', () => {
    render(<Badge>Homepage</Badge>);

    const badge = badgeWithText('Homepage');
    expect(badge.tagName).toBe('SPAN');
    expect(badge.dataset.tone).toBe('neutral');
    expect(badge.dataset.dot).toBeUndefined();
    expect(badge.querySelector('.dx-badge__dot')).toBeNull();
  });

  it.each(['positive', 'steel', 'accent', 'warning'] as const)('takes the %s tone', (tone) => {
    render(<Badge tone={tone}>Tag</Badge>);

    expect(badgeWithText('Tag').dataset.tone).toBe(tone);
  });

  it('puts a decorative dot before the text of a status pill', () => {
    render(
      <Badge tone="positive" hasDot>
        Running
      </Badge>,
    );

    const badge = badgeWithText('Running');
    const dot = badge.firstElementChild;
    expect(badge.dataset.dot).toBe('true');
    expect(dot?.className).toBe('dx-badge__dot');
    expect(dot?.getAttribute('aria-hidden')).toBe('true');
    expect(badge.textContent).toBe('Running');
  });

  it('adds the caller class and passes other span props through', () => {
    render(
      <Badge className="row-status" title="Since Dec 3">
        Live
      </Badge>,
    );

    const badge = badgeWithText('Live');
    expect(badge.className).toBe('dx-badge row-status');
    expect(badge.getAttribute('title')).toBe('Since Dec 3');
  });
});

describe('ExperimentStatusBadge', () => {
  it.each<[ExperimentBadgeStatus, string, string]>([
    ['draft', 'Draft', 'neutral'],
    ['running', 'Running', 'positive'],
    ['paused', 'Paused', 'warning'],
    ['completed', 'Completed', 'steel'],
    ['archived', 'Archived', 'neutral'],
    ['winner-shipped', 'Winner shipped', 'steel'],
    ['kept-control', 'Kept control', 'neutral'],
    ['no-difference', 'No difference', 'neutral'],
  ])('shows %s as "%s" in the %s tone, with a dot', (status, label, tone) => {
    render(<ExperimentStatusBadge status={status} />);

    const badge = badgeWithText(label);
    expect(badge.textContent).toBe(label);
    expect(badge.dataset.tone).toBe(tone);
    expect(badge.dataset.dot).toBe('true');
  });

  it('adds a detail after the label', () => {
    render(<ExperimentStatusBadge status="running" detail="Day 14" />);

    expect(badgeWithText('Running').textContent).toBe('Running · Day 14');
  });

  it('passes span props through to the badge', () => {
    render(<ExperimentStatusBadge status="draft" className="row-status" />);

    expect(badgeWithText('Draft').className).toBe('dx-badge row-status');
  });
});
