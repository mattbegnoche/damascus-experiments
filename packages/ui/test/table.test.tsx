import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DataTable, type DataTableColumn } from '../src';

interface ExperimentRow {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly visitors: number;
}

const ROWS: readonly ExperimentRow[] = [
  { id: 'exp_1', name: 'Homepage hero headline', type: 'A/B', visitors: 18402 },
  { id: 'exp_2', name: 'Pricing page layout', type: 'Split URL', visitors: 6120 },
];

const COLUMNS: readonly DataTableColumn<ExperimentRow>[] = [
  { key: 'name', header: 'Experiment', cell: (row) => row.name, isRowHeader: true, width: '40%' },
  { key: 'type', header: 'Type', cell: (row) => row.type },
  {
    key: 'visitors',
    header: 'Visitors',
    cell: (row) => row.visitors.toLocaleString('en-US'),
    isNumeric: true,
  },
  { key: 'actions', header: 'Actions', cell: () => 'More', align: 'end' },
];

function renderTable(rows: readonly ExperimentRow[] = ROWS): HTMLElement {
  render(
    <DataTable caption="Experiments" columns={COLUMNS} rows={rows} getRowKey={(row) => row.id} />,
  );
  return screen.getByRole('table', { name: 'Experiments' });
}

describe('DataTable', () => {
  it('is a table named by its caption, which is hidden on screen by default', () => {
    const table = renderTable();

    expect(table.className).toBe('dx-table');
    expect(table.querySelector('caption')?.className).toBe('dx-visually-hidden');
  });

  it('can show its caption', () => {
    render(
      <DataTable
        caption="Invoices"
        isCaptionVisible
        columns={COLUMNS}
        rows={ROWS}
        getRowKey={(row) => row.id}
      />,
    );

    expect(screen.getByText('Invoices').className).toBe('dx-table__caption');
  });

  it('heads each column', () => {
    renderTable();

    const headers = screen.getAllByRole('columnheader');
    expect(headers.map((header) => header.textContent)).toEqual([
      'Experiment',
      'Type',
      'Visitors',
      'Actions',
    ]);
    expect(headers.every((header) => header.getAttribute('scope') === 'col')).toBe(true);
    expect(headers[0]?.style.width).toBe('40%');
  });

  it('draws a row per item, in order, with the name as the row header', () => {
    const table = renderTable();

    const [, ...bodyRows] = within(table).getAllByRole('row');
    expect(bodyRows.map((row) => within(row).getByRole('rowheader').textContent)).toEqual([
      'Homepage hero headline',
      'Pricing page layout',
    ]);
    expect(Array.from(bodyRows[0]?.children ?? [], (cell) => cell.textContent)).toEqual([
      'Homepage hero headline',
      'A/B',
      '18,402',
      'More',
    ]);
    expect(screen.getAllByRole('rowheader')[0]?.getAttribute('scope')).toBe('row');
  });

  it('marks numeric and end-aligned columns for styling', () => {
    renderTable();

    const visitorsHeader = screen.getByRole('columnheader', { name: 'Visitors' });
    const visitorsCell = screen.getByRole('cell', { name: '18,402' });
    expect(visitorsHeader.dataset.numeric).toBe('true');
    expect(visitorsCell.dataset.numeric).toBe('true');
    expect(screen.getByRole('columnheader', { name: 'Actions' }).dataset.align).toBe('end');
    expect(screen.getByRole('columnheader', { name: 'Type' }).dataset.align).toBeUndefined();
  });

  it('says so in one full-width row when there are no items', () => {
    const table = renderTable([]);

    const [, emptyRow] = within(table).getAllByRole('row');
    const cell = within(emptyRow as HTMLElement).getByRole('cell');
    expect(cell.textContent).toBe('Nothing to show yet');
    expect(cell.getAttribute('colspan')).toBe('4');
  });

  it('takes its own empty message, class and table props', () => {
    render(
      <DataTable
        caption="Experiments"
        columns={COLUMNS}
        rows={[]}
        getRowKey={(row) => row.id}
        emptyMessage="No experiments match “hero”"
        className="experiments-table"
        aria-describedby="filters"
      />,
    );

    const table = screen.getByRole('table', { name: 'Experiments' });
    expect(within(table).getByRole('cell').textContent).toBe('No experiments match “hero”');
    expect(table.className).toBe('dx-table experiments-table');
    expect(table.getAttribute('aria-describedby')).toBe('filters');
  });
});
