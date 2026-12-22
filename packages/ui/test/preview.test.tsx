import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Preview } from '../preview/Preview';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('preview page', () => {
  it('shows every component in the light and dark themes without React warnings', () => {
    const consoleError = vi.spyOn(console, 'error');

    render(<Preview />);

    expect(screen.getByRole('region', { name: 'Light' }).dataset.theme).toBe('light');
    expect(screen.getByRole('region', { name: 'Dark' }).dataset.theme).toBe('dark');
    expect(screen.getAllByRole('table', { name: 'Experiments' })).toHaveLength(2);
    expect(screen.getAllByRole('radiogroup', { name: 'Appearance' })).toHaveLength(2);
    expect(consoleError).not.toHaveBeenCalled();
  });
});
