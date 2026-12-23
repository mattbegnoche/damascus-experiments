import type { PageMatch } from '@damascus/core';
import { PAGE_MATCHES } from '@damascus/core/schema';
import { Select, TextField } from '@damascus/ui';
import type { ReactElement } from 'react';

type PageMatchKind = PageMatch['match'];

const MATCH_LABELS: Readonly<Record<PageMatchKind, string>> = {
  all: 'All pages',
  exact: 'Is exactly',
  starts_with: 'Starts with',
  contains: 'Contains',
  ends_with: 'Ends with',
};

function isPageMatchKind(value: string): value is PageMatchKind {
  return (PAGE_MATCHES as readonly string[]).includes(value);
}

interface PageRuleFieldProps {
  readonly label: string;
  readonly page: PageMatch;
  /** An example path for the field, such as /pricing. */
  readonly placeholder: string;
  readonly error: string | undefined;
  readonly onChange: (page: PageMatch) => void;
}

/** Which pages something applies to: every page, or paths matching a rule. */
export function PageRuleField({
  label,
  page,
  placeholder,
  error,
  onChange,
}: PageRuleFieldProps): ReactElement {
  return (
    <div className="page-rule">
      <Select
        label={label}
        value={page.match}
        onChange={(event) => {
          if (isPageMatchKind(event.target.value)) {
            onChange({ ...page, match: event.target.value });
          }
        }}
      >
        {PAGE_MATCHES.map((match) => (
          <option key={match} value={match}>
            {MATCH_LABELS[match]}
          </option>
        ))}
      </Select>
      {page.match !== 'all' && (
        <TextField
          label="Path"
          isLabelHidden
          isMonospace
          placeholder={placeholder}
          value={page.path}
          onChange={(event) => onChange({ ...page, path: event.target.value })}
          error={error}
          className="page-rule__path"
        />
      )}
    </div>
  );
}
