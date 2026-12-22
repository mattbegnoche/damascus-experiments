import type { ReactElement, ReactNode, TableHTMLAttributes } from 'react';
import { cx } from '../internal/cx';

export interface DataTableColumn<Row> {
  /** Unique among the columns. */
  readonly key: string;
  readonly header: ReactNode;
  /** What the column shows for a row. */
  readonly cell: (row: Row) => ReactNode;
  /** Right-aligned tabular figures, for counts, rates and money. */
  readonly isNumeric?: boolean;
  /** `end` right-aligns the column, such as one holding row actions. */
  readonly align?: 'start' | 'end';
  /** Any CSS width, such as "23%". */
  readonly width?: string;
  /** The column that names each row, usually the first. Its cells become row headers. */
  readonly isRowHeader?: boolean;
}

export interface DataTableProps<Row>
  extends Omit<TableHTMLAttributes<HTMLTableElement>, 'children'> {
  /** Names the table. Hidden on screen unless `isCaptionVisible`, as cards carry their own heading. */
  caption: ReactNode;
  isCaptionVisible?: boolean;
  columns: readonly DataTableColumn<Row>[];
  rows: readonly Row[];
  /** A stable, unique key for each row, such as its id. */
  getRowKey: (row: Row) => string;
  /** Shown in place of rows when there are none. */
  emptyMessage?: ReactNode;
}

const DEFAULT_EMPTY_MESSAGE = 'Nothing to show yet';

function cellAttributes<Row>(column: DataTableColumn<Row>): Record<string, string | undefined> {
  return {
    'data-numeric': column.isNumeric ? 'true' : undefined,
    'data-align': column.align === 'end' ? 'end' : undefined,
  };
}

interface BodyRowProps<Row> {
  row: Row;
  columns: readonly DataTableColumn<Row>[];
}

function BodyRow<Row>({ row, columns }: BodyRowProps<Row>): ReactElement {
  return (
    <tr>
      {columns.map((column) =>
        column.isRowHeader ? (
          <th key={column.key} scope="row" {...cellAttributes(column)}>
            {column.cell(row)}
          </th>
        ) : (
          <td key={column.key} {...cellAttributes(column)}>
            {column.cell(row)}
          </td>
        ),
      )}
    </tr>
  );
}

/** A table of rows, such as the experiments list, with zebra rows and a hairline under the headers. */
export function DataTable<Row>({
  caption,
  isCaptionVisible = false,
  columns,
  rows,
  getRowKey,
  emptyMessage = DEFAULT_EMPTY_MESSAGE,
  className,
  ...rest
}: DataTableProps<Row>): ReactElement {
  return (
    <table {...rest} className={cx('dx-table', className)}>
      <caption className={isCaptionVisible ? 'dx-table__caption' : 'dx-visually-hidden'}>
        {caption}
      </caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              style={column.width === undefined ? undefined : { width: column.width }}
              {...cellAttributes(column)}
            >
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr>
            <td colSpan={columns.length} className="dx-table__empty">
              {emptyMessage}
            </td>
          </tr>
        ) : (
          rows.map((row) => <BodyRow key={getRowKey(row)} row={row} columns={columns} />)
        )}
      </tbody>
    </table>
  );
}
