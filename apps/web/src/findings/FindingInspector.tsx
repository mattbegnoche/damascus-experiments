import { Badge, Button, Card } from '@damascus/ui';
import { Icon } from '@damascus/ui/icons';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type ReactElement, type ReactNode, useId, useState } from 'react';
import { experimentsQuery, siteFindingsQuery } from '../api/queries';
import type { Finding } from '../api/schemas';
import { labelVariants } from '../results/variant-labels';
import {
  challengerWon,
  type FindingFacts,
  findingMarkdown,
  outcomeLines,
  relatedCaption,
  relatedFindings,
} from './finding-copy';

const ROW_ICON_SIZE = 15;

type CopyState = 'idle' | 'copied' | 'failed';

const COPY_MESSAGES: Readonly<Record<CopyState, string>> = {
  idle: '',
  copied: 'Copied',
  failed: "Couldn't copy. Your browser didn't allow it.",
};

interface InspectorSectionProps {
  readonly title: string;
  readonly children: ReactNode;
}

function InspectorSection({ title, children }: InspectorSectionProps): ReactElement {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="inspector-section">
      <h2 id={titleId} className="inspector-section__title">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Note({ children }: { readonly children: ReactNode }): ReactElement {
  return <p className="inspector-section__note">{children}</p>;
}

function Outcome({ facts }: { readonly facts: FindingFacts }): ReactElement {
  return (
    <InspectorSection title="Outcome">
      <Card padding="none">
        <ul className="inspector-rows">
          {outcomeLines(facts, Date.now()).map((line) => (
            <li key={line.title} className="inspector-row">
              <span className="inspector-row__icon" data-tone={line.tone}>
                <Icon name={line.icon} size={ROW_ICON_SIZE} />
              </span>
              <span className="inspector-row__text">
                <span className="inspector-row__title">{line.title}</span>
                {line.caption !== undefined && (
                  <span className="inspector-row__caption">{line.caption}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </InspectorSection>
  );
}

interface TagsProps {
  readonly tags: readonly string[];
  readonly onEdit: () => void;
}

function Tags({ tags, onEdit }: TagsProps): ReactElement {
  return (
    <InspectorSection title="Tags">
      <Card className="finding-tags">
        {tags.length > 0 ? (
          <ul className="finding-tags__list">
            {tags.map((tag, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: tags are plain text in their saved order.
              <li key={index}>
                <Badge>{tag}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <span className="finding-tags__empty">No tags yet.</span>
        )}
        <Button variant="plain" className="finding-tags__edit" onClick={onEdit}>
          {tags.length > 0 ? 'Edit Tags' : 'Add Tags'}
        </Button>
      </Card>
    </InspectorSection>
  );
}

interface ShareProps {
  readonly facts: FindingFacts;
  readonly finding: Finding;
}

function Share({ facts, finding }: ShareProps): ReactElement {
  const captionId = useId();
  const [copyState, setCopyState] = useState<CopyState>('idle');

  async function copy(): Promise<void> {
    // Cleared first, so copying again is announced again.
    setCopyState('idle');
    try {
      await navigator.clipboard.writeText(findingMarkdown(facts, finding, Date.now()));
      setCopyState('copied');
    } catch {
      // No clipboard outside a secure page, or the browser refused.
      setCopyState('failed');
    }
  }

  return (
    <InspectorSection title="Share">
      <Card padding="none">
        <button
          type="button"
          className="inspector-row inspector-row--action"
          aria-label="Copy as Markdown"
          aria-describedby={captionId}
          onClick={() => void copy()}
        >
          <span className="inspector-row__icon">
            <Icon name="copy" size={ROW_ICON_SIZE} />
          </span>
          <span className="inspector-row__text">
            <span className="inspector-row__title">Copy as Markdown</span>
            <span id={captionId} className="inspector-row__caption">
              For a wiki or a proposal
            </span>
          </span>
        </button>
      </Card>
      <p role="status" className="inspector-section__note">
        {COPY_MESSAGES[copyState]}
      </p>
    </InspectorSection>
  );
}

function Related({ facts, finding }: ShareProps): ReactElement {
  const { siteId } = facts.experiment;
  const { data: experiments } = useSuspenseQuery(experimentsQuery(siteId));
  const findings = useQuery(siteFindingsQuery(siteId));

  function content(): ReactNode {
    if (finding.tags.length === 0) {
      return <Note>Add tags to see other tests about the same idea.</Note>;
    }
    if (findings.isError) {
      return <Note>Couldn't load the other findings.</Note>;
    }
    if (!findings.data) {
      return <Note>Loading…</Note>;
    }
    const related = relatedFindings(finding, findings.data, experiments);
    if (related.length === 0) {
      return <Note>No other test shares these tags yet.</Note>;
    }
    const now = Date.now();
    return (
      <Card padding="none">
        <ul className="inspector-rows">
          {related.map(({ experiment }) => (
            <li key={experiment.id}>
              <Link
                to="/sites/$siteId/experiments/$experimentId"
                params={{ siteId, experimentId: experiment.id }}
                className="inspector-row inspector-row--action"
              >
                <span
                  className="related-dot"
                  data-tone={challengerWon(experiment) ? 'positive' : 'neutral'}
                />
                <span className="inspector-row__text">
                  <span className="inspector-row__title">{experiment.name}</span>
                  <span className="inspector-row__caption">
                    {relatedCaption(experiment, labelVariants(experiment.variants), now)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    );
  }

  return <InspectorSection title="Related Findings">{content()}</InspectorSection>;
}

interface FindingInspectorProps {
  readonly facts: FindingFacts;
  readonly finding: Finding;
  readonly onEditTags: () => void;
}

/** Beside the finding: how the test ended, its tags, a copy to share and the tests it relates to. */
export function FindingInspector({
  facts,
  finding,
  onEditTags,
}: FindingInspectorProps): ReactElement {
  return (
    <div className="findings__inspector">
      <Outcome facts={facts} />
      <Tags tags={finding.tags} onEdit={onEditTags} />
      <Share facts={facts} finding={finding} />
      <Related facts={facts} finding={finding} />
    </div>
  );
}
