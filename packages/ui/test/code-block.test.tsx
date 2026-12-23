import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CodeBlock } from '../src';

const SNIPPET = `<Experiment id="homepage-hero">
  <Variant name="a">Build sites your team can edit</Variant>
</Experiment>`;

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('CodeBlock', () => {
  it('shows the code as written, in a figure named by its label', () => {
    render(<CodeBlock label="src/pages/index.astro" code={SNIPPET} />);

    const figure = screen.getByRole('figure', { name: 'src/pages/index.astro' });
    expect(figure.querySelector('code')?.textContent).toBe(SNIPPET);
  });

  it('copies the code and says so', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    render(<CodeBlock label="src/pages/index.astro" code={SNIPPET} />);

    await user.click(screen.getByRole('button', { name: 'Copy' }));

    expect(writeText).toHaveBeenCalledWith(SNIPPET);
    expect(await navigator.clipboard.readText()).toBe(SNIPPET);
    expect(screen.getByRole('status').textContent).toBe('Copied');
  });

  it('forgets that it copied after a moment', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<CodeBlock label="src/pages/index.astro" code={SNIPPET} />);
    await user.click(screen.getByRole('button', { name: 'Copy' }));

    act(() => {
      vi.advanceTimersByTime(2_000);
    });

    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('says how to copy by hand when the clipboard refuses', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('Not allowed'));
    render(<CodeBlock label="src/pages/index.astro" code={SNIPPET} />);

    await user.click(screen.getByRole('button', { name: 'Copy' }));

    expect(screen.getByRole('status').textContent).toBe(
      "Couldn't copy. Select the code and copy it instead.",
    );
  });

  it('works without a label', () => {
    const { container } = render(<CodeBlock code="npm install @damascus/astro" />);

    expect(container.querySelector('figcaption')).toBeNull();
    expect(container.querySelector('code')?.textContent).toBe('npm install @damascus/astro');
  });
});
