import type { DataTableColumn } from '@damascus/ui';
import { ChanceMeter, DataTable } from '@damascus/ui';
import type { ReactElement } from 'react';
import type { Analysis, VariantResult } from '../api/schemas';
import { formatChance, formatCount, formatRate, formatUplift } from '../format';
import type { VariantLabel } from './variant-labels';
import { hasVisitors, isMultiVariant } from './verdict-copy';

interface Row {
  readonly result: VariantResult;
  readonly label: VariantLabel | undefined;
  readonly isControl: boolean;
}

function VariantName({ row }: { readonly row: Row }): ReactElement {
  return (
    <span className="variant-cell">
      <span className="variant-cell__title">{row.label?.title ?? row.result.key}</span>
      {row.label?.detail !== undefined && (
        <span className="variant-cell__detail">{row.label.detail}</span>
      )}
    </span>
  );
}

const BASE_COLUMNS: readonly DataTableColumn<Row>[] = [
  {
    key: 'variant',
    header: 'Variant',
    isRowHeader: true,
    cell: (row) => <VariantName row={row} />,
  },
  {
    key: 'visitors',
    header: 'Visitors',
    isNumeric: true,
    cell: (row) => formatCount(row.result.visitors),
  },
  {
    key: 'conversions',
    header: 'Conversions',
    isNumeric: true,
    cell: (row) => formatCount(row.result.conversions),
  },
  {
    key: 'rate',
    header: 'Conv. Rate',
    isNumeric: true,
    cell: (row) => formatRate(row.result.rate),
  },
  {
    key: 'uplift',
    header: 'Uplift',
    isNumeric: true,
    cell: (row) => (row.isControl ? 'Baseline' : formatUplift(row.result.uplift)),
  },
  {
    key: 'beat',
    header: 'Chance to Beat Control',
    width: '22%',
    cell: (row) =>
      row.result.chanceToBeatControl === null ? (
        '—'
      ) : (
        <ChanceMeter chance={row.result.chanceToBeatControl} />
      ),
  },
];

const BEST_COLUMN: DataTableColumn<Row> = {
  key: 'best',
  header: 'Chance to Be Best',
  isNumeric: true,
  cell: (row) => formatChance(row.result.chanceToBeBest),
};

interface VariantsTableProps {
  readonly analysis: Analysis;
  readonly labels: readonly VariantLabel[];
}

/** Each variant's visitors, conversions and chance, control first. */
export function VariantsTable({ analysis, labels }: VariantsTableProps): ReactElement {
  const byKey = new Map(labels.map((label) => [label.key, label]));
  const isMeasured = hasVisitors(analysis);
  const rows = analysis.variants.map(
    (result, index): Row => ({
      result: isMeasured ? result : { ...result, chanceToBeatControl: null, chanceToBeBest: null },
      label: byKey.get(result.key),
      isControl: index === 0,
    }),
  );
  const columns = isMultiVariant(analysis) ? [...BASE_COLUMNS, BEST_COLUMN] : BASE_COLUMNS;
  return (
    <DataTable
      caption="Variants"
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.result.key}
    />
  );
}
