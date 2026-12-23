import type { ReactElement } from 'react';
import { Badge, Button, type ExperimentBadgeStatus, ExperimentStatusBadge } from '../../src';
import { Row, Section } from './Section';

const STATUSES: readonly ExperimentBadgeStatus[] = [
  'draft',
  'running',
  'paused',
  'completed',
  'archived',
  'winner-shipped',
  'kept-control',
  'no-difference',
];

export function ActionsSection(): ReactElement {
  return (
    <>
      <Section title="Buttons">
        <Row>
          <Button variant="primary" icon="plus">
            New Experiment
          </Button>
          <Button icon="pause">Pause</Button>
          <Button trailingIcon="down">All Sites</Button>
          <Button variant="plain" icon="trash" aria-label="Remove URL rule" />
          <Button icon="more" aria-label="More actions" />
          <Button variant="destructive">Delete Workspace…</Button>
          <Button variant="primary" disabled>
            Launch
          </Button>
        </Row>
      </Section>
      <Section title="Status pills and tags">
        <Row>
          {STATUSES.map((status) => (
            <ExperimentStatusBadge key={status} status={status} />
          ))}
          <ExperimentStatusBadge status="running" detail="Day 14" />
        </Row>
        <Row>
          <Badge tone="positive">Paid</Badge>
          <Badge>Homepage</Badge>
          <Badge tone="steel">Webflow</Badge>
          <Badge tone="accent">Recommended</Badge>
          <Badge tone="warning" hasDot>
            Daily limit reached
          </Badge>
        </Row>
      </Section>
    </>
  );
}
