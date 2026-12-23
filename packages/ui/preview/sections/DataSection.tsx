import type { ReactElement } from 'react';
import {
  Card,
  ChanceMeter,
  DataTable,
  type DataTableColumn,
  type ExperimentBadgeStatus,
  ExperimentStatusBadge,
  Meter,
  SplitBar,
  StatCard,
} from '../../src';
import { Section } from './Section';

interface ExperimentRow {
  readonly id: string;
  readonly name: string;
  readonly status: ExperimentBadgeStatus;
  readonly visitors: number;
  readonly uplift: string;
  readonly chance: number;
}

const ROWS: readonly ExperimentRow[] = [
  {
    id: 'hero',
    name: 'Homepage hero headline',
    status: 'running',
    visitors: 18402,
    uplift: '+19.4%',
    chance: 0.987,
  },
  {
    id: 'pricing',
    name: 'Pricing page layout',
    status: 'running',
    visitors: 6120,
    uplift: '+2.1%',
    chance: 0.62,
  },
  {
    id: 'form',
    name: 'Demo form length',
    status: 'kept-control',
    visitors: 9844,
    uplift: '−12.0%',
    chance: 0.06,
  },
];

const COLUMNS: readonly DataTableColumn<ExperimentRow>[] = [
  { key: 'name', header: 'Experiment', cell: (row) => row.name, isRowHeader: true, width: '34%' },
  { key: 'status', header: 'Status', cell: (row) => <ExperimentStatusBadge status={row.status} /> },
  {
    key: 'visitors',
    header: 'Visitors',
    cell: (row) => row.visitors.toLocaleString('en-US'),
    isNumeric: true,
  },
  { key: 'uplift', header: 'Uplift', cell: (row) => row.uplift, isNumeric: true },
  {
    key: 'chance',
    header: 'Chance to Beat Control',
    cell: (row) => <ChanceMeter chance={row.chance} />,
    width: '26%',
  },
];

export function DataSection(): ReactElement {
  return (
    <>
      <Section title="Stat cards">
        <div className="preview__stats">
          <StatCard label="Running" value={4} caption="across 6 pages on acme.com" />
          <StatCard label="Visitors Bucketed" value="64,226" caption="same visitor, same variant" />
        </div>
      </Section>
      <Section title="Table">
        <Card padding="none">
          <DataTable
            caption="Experiments"
            columns={COLUMNS}
            rows={ROWS}
            getRowKey={(row) => row.id}
          />
        </Card>
      </Section>
      <Section title="Meters and traffic split">
        <Card>
          <div className="preview__stack">
            <Meter aria-label="Progress to 99%" value={61} valueText="61% of 99%" />
            <Meter aria-label="Pageviews this month" value={100} tone="positive" />
            <SplitBar
              segments={[
                { key: 'a', label: 'Control', share: 50 },
                { key: 'b', label: 'Variant B', share: 50 },
              ]}
            />
            <SplitBar
              segments={[
                { key: 'a', label: 'Control', share: 34 },
                { key: 'b', label: 'Variant B', share: 33 },
                { key: 'c', label: 'Variant C', share: 33 },
              ]}
            />
          </div>
        </Card>
      </Section>
    </>
  );
}
