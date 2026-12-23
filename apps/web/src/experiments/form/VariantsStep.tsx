import { Button, CodeBlock, seriesColor, TextField } from '@damascus/ui';
import { Icon } from '@damascus/ui/icons';
import { type ReactElement, useId } from 'react';
import type { Site } from '../../api/schemas';
import { platformLabel } from '../../platforms';
import {
  addVariant,
  canAddVariant,
  canRemoveVariant,
  type ExperimentDraft,
  removeVariant,
  variantTitle,
} from './experiment-draft';
import { type ExperimentErrors, variantNameField } from './experiment-validate';
import { installSnippet } from './install-snippet';

const NAME_MAX_LENGTH = 120;
const SITE_ICON_SIZE = 16;

/** The package each platform's sites install, for the site card. */
const SDK_PACKAGES: Readonly<Record<string, string>> = {
  astro: '@damascus/astro',
  next: '@damascus/next',
};

/** When to deploy the code, before a test launches and once it's live. */
const DEPLOY_NOTES = {
  draft:
    'Deploy it while the test is a draft: everyone sees control, and nothing is counted until the test launches.',
  live: 'The test is live, so deploy a new variant’s code before saving. Until then, visitors put in it see control and aren’t counted.',
} as const;

interface VariantsStepProps {
  readonly draft: ExperimentDraft;
  readonly errors: ExperimentErrors;
  readonly site: Site;
  /** The test is running or paused, so its code is already on the site. */
  readonly isLive?: boolean;
  readonly onChange: (changes: Partial<ExperimentDraft>) => void;
}

/** Step 2: the variants, and the code that puts them on the page. */
export function VariantsStep({
  draft,
  errors,
  site,
  isLive = false,
  onChange,
}: VariantsStepProps): ReactElement {
  const variantsHeadingId = useId();
  const codeHeadingId = useId();
  const titled = draft.variants.map((variant, index) => ({
    ...variant,
    title: variantTitle(variant.key, index),
  }));
  const snippet = installSnippet(site.platform, draft.key, titled);
  const sdk = SDK_PACKAGES[site.platform];

  function rename(key: string, name: string): void {
    onChange({
      variants: draft.variants.map((variant) =>
        variant.key === key ? { ...variant, name } : variant,
      ),
    });
  }

  return (
    <div className="experiment-sheet__columns">
      <section className="experiment-sheet__column" aria-labelledby={variantsHeadingId}>
        <h3 id={variantsHeadingId} className="experiment-sheet__label">
          Variants
        </h3>
        <div className="variant-rows">
          <ul className="variant-rows__list">
            {titled.map((variant, index) => (
              <li key={variant.key} className="variant-row">
                <span
                  className="variant-row__dot"
                  style={{ background: seriesColor(index) }}
                  aria-hidden="true"
                />
                <span className="variant-row__title">{variant.title}</span>
                <TextField
                  label={`${variant.title} Name`}
                  isLabelHidden
                  placeholder={index === 0 ? 'What visitors see now' : 'What it changes'}
                  value={variant.name}
                  maxLength={NAME_MAX_LENGTH}
                  onChange={(event) => rename(variant.key, event.target.value)}
                  error={errors[variantNameField(variant.key)]}
                  className="variant-row__name"
                />
                {snippet && <code className="variant-row__code">{`name="${variant.key}"`}</code>}
                {canRemoveVariant(draft.variants, variant.key) && (
                  <Button
                    variant="plain"
                    icon="trash"
                    aria-label={`Remove ${variant.title}`}
                    className="variant-row__remove"
                    onClick={() =>
                      onChange({ variants: removeVariant(draft.variants, variant.key) })
                    }
                  />
                )}
              </li>
            ))}
          </ul>
          {canAddVariant(draft.variants) && (
            <Button
              variant="plain"
              icon="plus"
              className="variant-rows__add"
              onClick={() => onChange({ variants: addVariant(draft.variants) })}
            >
              Add Variant
            </Button>
          )}
        </div>
        <p className="experiment-sheet__note">
          Names are optional. They label the variants in the results.
        </p>
      </section>
      <div className="experiment-sheet__column">
        <div className="experiment-sheet__label">Site</div>
        <div className="info-card">
          <Icon name="code" size={SITE_ICON_SIZE} className="info-card__icon" />
          <div className="info-card__text">
            <span className="info-card__title">{site.domain}</span>
            <span className="info-card__detail">
              {sdk ? `${platformLabel(site.platform)} · ${sdk}` : platformLabel(site.platform)}
            </span>
          </div>
        </div>
        {snippet ? (
          <section className="experiment-sheet__group" aria-labelledby={codeHeadingId}>
            <h3 id={codeHeadingId} className="experiment-sheet__label">
              Add the variants in code
            </h3>
            <CodeBlock label={snippet.label} code={snippet.code} />
            <p className="experiment-sheet__note">
              {isLive ? DEPLOY_NOTES.live : DEPLOY_NOTES.draft}
            </p>
          </section>
        ) : (
          <p className="experiment-sheet__note">
            {`Tests run on Astro and Next.js sites for now, so ${platformLabel(site.platform)} sites have nothing to install yet. Webflow’s head script comes next.`}
          </p>
        )}
      </div>
    </div>
  );
}
