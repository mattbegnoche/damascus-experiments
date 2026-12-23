/** A variant as the install code names it. */
export interface SnippetVariant {
  readonly key: string;
  /** "Control", "Variant B" and so on. */
  readonly title: string;
  /** What it shows, if someone said; may be blank. */
  readonly name: string;
}

/** The code that puts a test on a page, and where it goes. */
export interface InstallSnippet {
  readonly label: string;
  readonly code: string;
}

const KEY_STAND_IN = 'your-test-key';

/** Puts text in a comment in the page's language, without letting it close the comment early. */
type Comment = (text: string) => string;

const HTML_COMMENT: Comment = (text) => `<!-- ${text.replaceAll('--', '–')} -->`;
const JSX_COMMENT: Comment = (text) => `{/* ${text.replaceAll('*/', '* /')} */}`;

/** "Control", or "Variant B: Book a call" when the variant has its own name. */
function placeholderText(variant: SnippetVariant): string {
  const name = variant.name.trim();
  return name === '' || name.toLowerCase() === variant.title.toLowerCase()
    ? variant.title
    : `${variant.title}: ${name}`;
}

function experimentTag(
  key: string,
  variants: readonly SnippetVariant[],
  comment: Comment,
): string[] {
  const id = key.trim() === '' ? KEY_STAND_IN : key.trim();
  return [
    `<Experiment id="${id}">`,
    ...variants.flatMap((variant) => [
      `  <Variant name="${variant.key}">`,
      `    ${comment(placeholderText(variant))}`,
      '  </Variant>',
    ]),
    '</Experiment>',
  ];
}

/**
 * The components that run a test on a page, for the platforms with an SDK.
 * Each variant holds a placeholder for what it shows. Webflow's head script
 * comes later, so other platforms have nothing to install yet.
 */
export function installSnippet(
  platform: string,
  key: string,
  variants: readonly SnippetVariant[],
): InstallSnippet | null {
  switch (platform) {
    case 'astro':
      return {
        label: 'In the page’s .astro file',
        code: [
          '---',
          "import Experiment from '@damascus/astro/Experiment.astro';",
          "import Variant from '@damascus/astro/Variant.astro';",
          '',
          'export const prerender = false;',
          '---',
          '',
          ...experimentTag(key, variants, HTML_COMMENT),
        ].join('\n'),
      };
    case 'next':
      return {
        label: 'In the page’s component',
        code: [
          "import { Experiment, Variant } from '@damascus/next';",
          '',
          ...experimentTag(key, variants, JSX_COMMENT),
        ].join('\n'),
      };
    default:
      return null;
  }
}
