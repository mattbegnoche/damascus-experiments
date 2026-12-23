import { Badge, Button, Card } from '@damascus/ui';
import { Icon } from '@damascus/ui/icons';
import { type ReactElement, type ReactNode, useId } from 'react';
import type { Finding } from '../api/schemas';
import { formatChance, formatCount, formatUplift, upliftDirection } from '../format';
import {
  type FindingFacts,
  type FindingNumbers,
  findingNumbers,
  findingSummary,
  isBlankFinding,
} from './finding-copy';

const IDEA_ICON_SIZE = 15;

interface FindingCardProps {
  readonly facts: FindingFacts;
  readonly finding: Finding;
  readonly onEdit: () => void;
  /** Starts a new test from one of the ideas under Test Next. */
  readonly onDraft?: (idea: string) => void;
}

interface FindingSectionProps {
  readonly title: string;
  readonly children: ReactNode;
}

function FindingSection({ title, children }: FindingSectionProps): ReactElement {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="finding-section">
      <h3 id={titleId} className="finding-eyebrow">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Empty({ children }: { readonly children: ReactNode }): ReactElement {
  return <p className="finding-section__empty">{children}</p>;
}

/** The four numbers under the headline, each value over what it counts. */
function FindingStats({ numbers }: { readonly numbers: FindingNumbers }): ReactElement {
  const isRise = numbers.uplift !== null && upliftDirection(numbers.uplift) > 0;
  const stats = [
    { id: 'uplift', value: formatUplift(numbers.uplift), label: numbers.goalName, isRise },
    {
      id: 'chance',
      value: formatChance(numbers.chance),
      label: numbers.chanceLabel,
      isRise: false,
    },
    { id: 'visitors', value: formatCount(numbers.visitors), label: 'visitors', isRise: false },
    { id: 'duration', value: numbers.duration, label: numbers.range, isRise: false },
  ];
  return (
    <ul className="finding-stats" aria-label="Key Numbers">
      {stats.map((stat) => (
        <li key={stat.id} className="finding-stat">
          <span className="finding-stat__value" data-positive={stat.isRise ? 'true' : undefined}>
            {stat.value}
          </span>
          <span className="finding-stat__label">{stat.label}</span>
        </li>
      ))}
    </ul>
  );
}

function TestedVariants({ facts }: { readonly facts: FindingFacts }): ReactElement {
  return (
    <ul className="tested">
      {facts.labels.map((label) => {
        const isWinner = label.key === facts.experiment.winner;
        return (
          <li key={label.key} className="tested__variant">
            <span className="tested__label">
              {label.title}
              {isWinner && <Badge tone="positive">Winner</Badge>}
            </span>
            <span className="tested__name" data-winner={isWinner ? 'true' : undefined}>
              {label.detail ?? label.title}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Points({ points }: { readonly points: readonly string[] }): ReactElement {
  return (
    <ul className="finding-points">
      {points.map((point, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: plain text in its saved order, and two points can read the same.
        <li key={index}>{point}</li>
      ))}
    </ul>
  );
}

interface IdeasProps {
  readonly ideas: readonly string[];
  readonly onDraft: ((idea: string) => void) | undefined;
}

function Ideas({ ideas, onDraft }: IdeasProps): ReactElement {
  const ideaId = useId();
  return (
    <ul className="finding-ideas">
      {ideas.map((idea, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: plain text in its saved order, and two ideas can read the same.
        <li key={index} className="finding-idea">
          <Icon name="flask" size={IDEA_ICON_SIZE} />
          <span id={`${ideaId}-${index}`} className="finding-idea__text">
            {idea}
          </span>
          {onDraft && (
            <Button
              icon="plus"
              aria-describedby={`${ideaId}-${index}`}
              onClick={() => onDraft(idea)}
            >
              Draft Test
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The finding: its headline and numbers, what was tested and why, what was learned and what's next. */
export function FindingCard({ facts, finding, onEdit, onDraft }: FindingCardProps): ReactElement {
  const titleId = useId();
  const summary = findingSummary(facts);
  const numbers = findingNumbers(facts, Date.now());
  const { hypothesis } = facts.experiment;

  return (
    <Card as="section" aria-labelledby={titleId} className="finding">
      <div className="finding__top">
        <h2 id={titleId} className="finding-eyebrow">
          The Finding
        </h2>
        <Button onClick={onEdit}>
          {isBlankFinding(finding) ? 'Write the Finding' : 'Edit Finding'}
        </Button>
      </div>
      {finding.headline === '' ? (
        <p className="finding__headline" data-empty="true">
          Sum up what this test taught you in one sentence.
        </p>
      ) : (
        <p className="finding__headline">{finding.headline}</p>
      )}
      {summary !== undefined && <p className="finding__summary">{summary}</p>}
      {numbers && <FindingStats numbers={numbers} />}
      <FindingSection title="What We Tested">
        <TestedVariants facts={facts} />
      </FindingSection>
      <FindingSection title="Why We Ran It">
        {hypothesis ? (
          <>
            <p className="finding-section__text">{hypothesis}</p>
            <p className="finding-section__note">From the test’s setup</p>
          </>
        ) : (
          <Empty>The test was set up without a hypothesis.</Empty>
        )}
      </FindingSection>
      <FindingSection title="What We Learned">
        {finding.learned.length > 0 ? (
          <Points points={finding.learned} />
        ) : (
          <Empty>Nothing written yet.</Empty>
        )}
      </FindingSection>
      <FindingSection title="Test Next">
        {finding.next.length > 0 ? (
          <Ideas ideas={finding.next} onDraft={onDraft} />
        ) : (
          <Empty>No ideas written yet.</Empty>
        )}
      </FindingSection>
    </Card>
  );
}
