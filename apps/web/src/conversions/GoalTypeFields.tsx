import { SCROLL_DEPTHS } from '@damascus/core/schema';
import { CodeBlock, SegmentedControl, Switch, TextField } from '@damascus/ui';
import { type ReactElement, type ReactNode, useId } from 'react';
import { PageRuleField } from '../forms/PageRuleField';
import {
  clickHint,
  convertSnippet,
  type DraftErrors,
  type GoalDraft,
  type ScrollDepth,
} from './goal-form';

const DEPTH_OPTIONS = SCROLL_DEPTHS.map((depth) => ({ value: String(depth), label: `${depth}%` }));

interface GoalTypeFieldsProps {
  readonly draft: GoalDraft;
  readonly errors: DraftErrors;
  readonly platform: string;
  readonly onChange: (changes: Partial<GoalDraft>) => void;
}

function isScrollDepth(value: number): value is ScrollDepth {
  return (SCROLL_DEPTHS as readonly number[]).includes(value);
}

interface SwitchFieldProps {
  readonly label: string;
  readonly hint: ReactNode;
  readonly isChecked: boolean;
  readonly onCheckedChange: (isChecked: boolean) => void;
}

/** A setting that is on or off, with a line on what it does. */
function SwitchField({ label, hint, isChecked, onCheckedChange }: SwitchFieldProps): ReactElement {
  const id = useId();
  return (
    <div className="switch-field">
      <div className="switch-field__text">
        <label htmlFor={id} className="switch-field__label">
          {label}
        </label>
        <p id={`${id}-hint`} className="dx-field__hint">
          {hint}
        </p>
      </div>
      <Switch
        id={id}
        checked={isChecked}
        onCheckedChange={onCheckedChange}
        aria-describedby={`${id}-hint`}
      />
    </div>
  );
}

function optionalNumber(value: string): number | undefined {
  const number = Number(value);
  return value.trim() === '' || Number.isNaN(number) ? undefined : number;
}

/** The fields one type of goal needs, as the canvas's Conversions editor lays them out. */
export function GoalTypeFields({
  draft,
  errors,
  platform,
  onChange,
}: GoalTypeFieldsProps): ReactElement {
  const depthLabelId = useId();
  const pages = (label = 'Pages') => (
    <PageRuleField
      label={label}
      placeholder="/thank-you"
      page={draft.page}
      error={errors.path}
      onChange={(page) => onChange({ page })}
    />
  );

  switch (draft.type) {
    case 'click':
      return (
        <>
          <TextField
            label="Element"
            isMonospace
            placeholder=".hero .button-primary"
            value={draft.selector}
            onChange={(event) => onChange({ selector: event.target.value })}
            hint={clickHint(platform, draft.key)}
            error={errors.selector}
          />
          {pages()}
        </>
      );
    case 'submit':
      return (
        <>
          <TextField
            label="Form"
            isMonospace
            placeholder="#demo-form"
            value={draft.selector}
            onChange={(event) => onChange({ selector: event.target.value })}
            hint="A CSS selector for the form. Leave it empty to count any form on these pages."
            error={errors.selector}
          />
          {platform === 'webflow' && (
            <SwitchField
              label="Only Successful Submissions"
              hint="Waits for Webflow’s success message before counting."
              isChecked={draft.successOnly}
              onCheckedChange={(successOnly) => onChange({ successOnly })}
            />
          )}
          {pages()}
        </>
      );
    case 'pageview': {
      const path =
        draft.page.match === 'all' || draft.page.path.trim() === ''
          ? '/thank-you'
          : draft.page.path.trim();
      return (
        <>
          {pages('URL')}
          <SwitchField
            label="Ignore Query Strings"
            hint={`Counts ${path}?plan=pro as ${path}.`}
            isChecked={draft.page.ignoreQuery}
            onCheckedChange={(ignoreQuery) => onChange({ page: { ...draft.page, ignoreQuery } })}
          />
        </>
      );
    }
    case 'scroll':
      return (
        <>
          <div className="dx-field">
            <span id={depthLabelId} className="dx-field__label">
              Depth
            </span>
            <SegmentedControl
              aria-labelledby={depthLabelId}
              options={DEPTH_OPTIONS}
              value={String(draft.depth)}
              onValueChange={(value) => {
                const depth = Number(value);
                if (isScrollDepth(depth)) {
                  onChange({ depth });
                }
              }}
            />
            <p className="dx-field__hint">
              Measured against the full page height, so long posts aren’t favored.
            </p>
          </div>
          {pages()}
        </>
      );
    case 'time':
      return (
        <>
          <TextField
            label="Time on Page"
            type="number"
            inputMode="numeric"
            min={1}
            max={3600}
            step={1}
            value={draft.seconds}
            onChange={(event) => onChange({ seconds: event.target.value })}
            hint="In seconds, up to an hour."
            error={errors.seconds}
          />
          <SwitchField
            label="Count Active Time Only"
            hint="Pauses while the tab is hidden."
            isChecked={draft.activeOnly}
            onCheckedChange={(activeOnly) => onChange({ activeOnly })}
          />
          {pages()}
        </>
      );
    case 'code':
      return (
        <>
          <TextField
            label="Event Name"
            isMonospace
            placeholder="trial_started"
            value={draft.event}
            onChange={(event) => onChange({ event: event.target.value })}
            error={errors.event}
          />
          <div className="dx-field">
            <CodeBlock
              label={platform === 'webflow' ? 'Any script on the page' : "Your site's code"}
              code={convertSnippet(platform, draft.event, optionalNumber(draft.value))}
            />
            <p className="dx-field__hint">
              {platform === 'webflow'
                ? 'Call it from a Webflow embed, a form handler or any script on the page.'
                : 'Call it in the browser, such as from a form handler or a client component.'}
            </p>
          </div>
        </>
      );
  }
}
