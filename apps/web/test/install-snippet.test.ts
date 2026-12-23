import { describe, expect, it } from 'vitest';
import { installSnippet } from '../src/experiments/form/install-snippet';

const VARIANTS = [
  { key: 'a', title: 'Control', name: '' },
  { key: 'b', title: 'Variant B', name: 'Book a call' },
] as const;

describe('installSnippet', () => {
  it('writes the Astro components, on a page rendered on demand', () => {
    expect(installSnippet('astro', 'booking-copy', VARIANTS)).toEqual({
      label: 'In the page’s .astro file',
      code: [
        '---',
        "import Experiment from '@damascus/astro/Experiment.astro';",
        "import Variant from '@damascus/astro/Variant.astro';",
        '',
        'export const prerender = false;',
        '---',
        '',
        '<Experiment id="booking-copy">',
        '  <Variant name="a">',
        '    <!-- Control -->',
        '  </Variant>',
        '  <Variant name="b">',
        '    <!-- Variant B: Book a call -->',
        '  </Variant>',
        '</Experiment>',
      ].join('\n'),
    });
  });

  it('writes the Next.js components', () => {
    expect(installSnippet('next', 'booking-copy', VARIANTS)).toEqual({
      label: 'In the page’s component',
      code: [
        "import { Experiment, Variant } from '@damascus/next';",
        '',
        '<Experiment id="booking-copy">',
        '  <Variant name="a">',
        '    {/* Control */}',
        '  </Variant>',
        '  <Variant name="b">',
        '    {/* Variant B: Book a call */}',
        '  </Variant>',
        '</Experiment>',
      ].join('\n'),
    });
  });

  it('keeps a name from closing its comment early', () => {
    const tricky = [
      { key: 'a', title: 'Control', name: 'Old -- new */ copy' },
      { key: 'b', title: 'Variant B', name: '' },
    ];

    const astro = installSnippet('astro', 'booking-copy', tricky)?.code;
    const next = installSnippet('next', 'booking-copy', tricky)?.code;

    expect(astro).toContain('    <!-- Control: Old – new */ copy -->');
    expect(next).toContain('    {/* Control: Old -- new * / copy */}');
  });

  it('uses a stand-in until the test has a key', () => {
    expect(installSnippet('next', ' ', VARIANTS)?.code).toContain(
      '<Experiment id="your-test-key">',
    );
  });

  it('has nothing to offer a platform without an SDK yet', () => {
    expect(installSnippet('webflow', 'booking-copy', VARIANTS)).toBeNull();
    expect(installSnippet('other', 'booking-copy', VARIANTS)).toBeNull();
  });
});
