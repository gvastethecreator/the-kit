import "./table-data.css";
import * as React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { useRafCallback } from "@/hooks/use-raf-callback";
import { useSurfaceSkin } from "@/lib/content-skin";
import {
  TableBody,
  TableCell,
  TableElement,
  TableFrame,
  TableHead,
  TableHeader,
  TableRow,
  tableVariants,
  type TableBaseProps,
} from "@/lib/table-parts";
import { cn } from "@/lib/utils";

/** Only a table that edits brings its fields. */
const CellEditor = React.lazy(() => import("@/lib/table-editor"));

/** Everything that the table says. */
export const TABLE_LABELS = {
  selectAll: "Select all rows",
  selectRow: (key: string) => `Select row ${key}`,
  resize: (column: string) => `Resize ${column} column`,
  rows: (count: number) => `${count} ${count === 1 ? "row" : "rows"}`,
  selected: (count: number) => `${count} selected`,
  sorted: "Sorted",
  empty: "Nothing to show yet.",
  failed: "Could not load",
  loading: "Loading table",
};
export type TableLabels = typeof TABLE_LABELS;

export interface TableSort<T extends object> {
  key: Extract<keyof T, string>;
  direction: "asc" | "desc";
}
export type TableCellEditor =
  | { type: "number"; min?: number; max?: number; step?: number }
  | { type: "select"; options: { value: string; label: string }[] }
  | { type: "checkbox" };
export interface TableColumn<T extends object> {
  key: Extract<keyof T, string>;
  label: React.ReactNode;
  /** A press on its name goes up, down and back to no order. */
  sortable?: boolean;
  align?: "left" | "center" | "right";
  /** Aligned as numbers. */
  numeric?: boolean;
  width?: string | number;
  className?: string;
  headerClassName?: string;
  /** A field in every cell. The app puts the value in the row, in `onCellCommit`. */
  editor?: TableCellEditor;
  /** Its name beside every value when the rows stack. */
  cellLabel?: string;
  render?: (value: T[Extract<keyof T, string>], row: T, index: number) => React.ReactNode;
}
export type InteractiveTableProps<T extends object> = TableBaseProps & {
  interactive: true;
  columns: readonly TableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T, index: number) => string;
  resizableColumns?: boolean;
  stickyFirstColumn?: boolean;
  onCellCommit?: (row: T, column: TableColumn<T>["key"], value: number | string | boolean) => void;
  /** Boxes to choose rows. A press on a row chooses it too. */
  selectable?: boolean;
  /** A line of light beside a chosen row. */
  selectionBar?: boolean;
  selectedKeys?: string[];
  defaultSelectedKeys?: string[];
  onSelectedKeysChange?: (keys: string[]) => void;
  defaultSort?: TableSort<T> | null;
  onSortChange?: (sort: TableSort<T> | null) => void;
  loading?: boolean;
  /** What it says without rows. */
  empty?: React.ReactNode;
  /** In place of the rows. */
  error?: React.ReactNode;
  /** Over the table. It also names it. */
  caption?: React.ReactNode;
  labels?: Partial<TableLabels>;
};

const nameOf = <T extends object>(column: TableColumn<T>) =>
  column.cellLabel ?? (typeof column.label === "string" ? column.label : column.key);

function textOf(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "object") {
    if (value instanceof Date) return value.toISOString();
    try {
      return JSON.stringify(value);
    } catch {
      return Object.prototype.toString.call(value);
    }
  }
  return String(value);
}
function compare(a: unknown, b: unknown) {
  if (a == null || b == null) return Number(b == null) - Number(a == null);
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  return textOf(a).localeCompare(textOf(b), undefined, { numeric: true, sensitivity: "base" });
}
function nextSort<T extends object>(
  now: TableSort<T> | null,
  key: Extract<keyof T, string>,
): TableSort<T> | null {
  if (now?.key !== key) return { key, direction: "asc" };
  return now.direction === "asc" ? { key, direction: "desc" } : null;
}
/** What already does something with a press. */
const PRESSED = "button, a, input, label, select, [role=checkbox], [data-slot=table-cell-editor]";

/** The edge of a column, to drag it or move it with the arrow keys. */
function ResizeHandle({ label, onWidth }: { label: string; onWidth: (width: number) => void }) {
  const drag = React.useRef<{ id: number; x: number; width: number } | null>(null);
  const move = useRafCallback(onWidth);
  const widthOf = (element: Element) => element.parentElement!.getBoundingClientRect().width;
  return (
    <button
      type="button"
      aria-label={label}
      data-slot="table-resize"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
          id: event.pointerId,
          x: event.clientX,
          width: widthOf(event.currentTarget),
        };
      }}
      onPointerMove={(event) => {
        const held = drag.current;
        if (held?.id === event.pointerId) move(held.width + event.clientX - held.x);
      }}
      onPointerCancel={() => {
        move.cancel();
        drag.current = null;
      }}
      onLostPointerCapture={() => {
        move.flush();
        drag.current = null;
      }}
      onKeyDown={(event) => {
        const way = event.key === "ArrowRight" ? 8 : event.key === "ArrowLeft" ? -8 : 0;
        if (!way) return;
        event.preventDefault();
        onWidth(widthOf(event.currentTarget) + way);
      }}
    />
  );
}

/** A table that sorts, selects and edits the rows it is given. */
export function InteractiveTable<T extends object>({
  className,
  containerClassName,
  variant = "default",
  density = "default",
  stickyHeader = true,
  layout = "auto",
  interactive: _interactive,
  columns,
  resizableColumns = false,
  stickyFirstColumn = false,
  onCellCommit,
  rows,
  rowKey,
  selectable = false,
  selectionBar = false,
  selectedKeys,
  defaultSelectedKeys,
  onSelectedKeysChange,
  defaultSort = null,
  onSortChange,
  loading = false,
  empty,
  error,
  caption,
  labels: given,
  animationEngine,
  motion,
  skin: ownSkin,
  "aria-label": label,
  ...tableProps
}: InteractiveTableProps<T>) {
  const labels = { ...TABLE_LABELS, ...given };
  const skin = useSurfaceSkin(ownSkin);
  const captionId = React.useId();
  const [widths, setWidths] = React.useState<Record<string, number>>({});
  const [sort, setSort] = React.useState<TableSort<T> | null>(defaultSort);
  const [kept, setKept] = React.useState<string[]>(defaultSelectedKeys ?? []);
  const selected = selectedKeys ?? kept;
  const select = (next: string[]) => {
    if (selectedKeys === undefined) setKept(next);
    onSelectedKeysChange?.(next);
  };

  const sorted = React.useMemo(() => {
    if (!sort) return rows;
    const way = sort.direction === "asc" ? 1 : -1;
    return [...rows].sort((left, right) => way * compare(left[sort.key], right[sort.key]));
  }, [rows, sort]);
  const keys = sorted.map((row, index) => rowKey(row, index));
  const chosen = new Set(selected);
  const count = keys.filter((key) => chosen.has(key)).length;
  const all = keys.length > 0 && count === keys.length;
  const toggle = (key: string) =>
    select(chosen.has(key) ? selected.filter((item) => item !== key) : [...selected, key]);

  const state = error ? "error" : loading ? "loading" : sorted.length === 0 ? "empty" : "ready";
  const ready = state === "ready";
  const by = sort && columns.find((column) => column.key === sort.key);
  /** The first column stays while the others go under it. */
  const pinned = (column?: TableColumn<T>) =>
    stickyFirstColumn && (column ? !selectable && column === columns[0] : selectable)
      ? { "data-pinned": "" }
      : undefined;
  const alignOf = (column: TableColumn<T>) => (column.numeric ? "right" : (column.align ?? "left"));

  const message = (role: "status" | "alert", content: React.ReactNode) => (
    <TableRow data-message="">
      <TableCell colSpan={columns.length + (selectable ? 1 : 0)}>
        <div role={role} data-slot={role === "alert" ? "table-error" : "table-empty"}>
          {content}
        </div>
      </TableCell>
    </TableRow>
  );
  const cell = (column: TableColumn<T>, row: T, index: number, key: string) => {
    const value = row[column.key];
    const plain = column.render
      ? column.render(value, row, index)
      : value == null
        ? "—"
        : String(value);
    if (!column.editor || !onCellCommit) return plain;
    return (
      <div data-slot="table-cell-editor">
        <React.Suspense fallback={plain}>
          <CellEditor
            editor={column.editor}
            value={value}
            label={`${nameOf(column)} ${key}`}
            skin={skin === "instrument" || skin === "console" ? "instrument" : "flat"}
            animationEngine={animationEngine}
            motion={motion}
            onCommit={(next) => onCellCommit(row, column.key, next)}
          />
        </React.Suspense>
      </div>
    );
  };

  return (
    <TableFrame
      variant={variant}
      skin={skin}
      animationEngine={animationEngine}
      motion={motion}
      layout={layout}
      containerClassName={containerClassName}
      stickyStart={stickyFirstColumn}
      before={
        caption ? (
          <div id={captionId} data-slot="table-title">
            {caption}
          </div>
        ) : null
      }
      after={
        ready ? (
          <div data-slot="table-status">
            <span aria-live="polite">
              {labels.rows(sorted.length)}
              {selectable ? (
                <span data-some={count > 0 || undefined}> · {labels.selected(count)}</span>
              ) : null}
            </span>
            {by && sort ? (
              <span>
                {labels.sorted} · {nameOf(by)} {sort.direction === "asc" ? "↑" : "↓"}
              </span>
            ) : null}
          </div>
        ) : null
      }
    >
      <TableElement
        data-slot="table"
        data-interactive=""
        data-density={density}
        data-state={state}
        data-sticky-header={stickyHeader || undefined}
        aria-label={label}
        aria-labelledby={!label && caption ? captionId : undefined}
        aria-busy={loading || undefined}
        className={cn(tableVariants({ density }), className)}
        {...tableProps}
      >
        <TableHeader>
          <TableRow>
            {selectable ? (
              <TableHead data-select="" {...pinned()}>
                <Checkbox
                  motion={motion}
                  size="sm"
                  checked={all}
                  indeterminate={count > 0 && !all}
                  onCheckedChange={() => select(all ? [] : keys)}
                  aria-label={labels.selectAll}
                  disabled={!ready}
                />
              </TableHead>
            ) : null}
            {columns.map((column) => {
              const direction = sort?.key === column.key ? sort.direction : undefined;
              const width = widths[column.key];
              return (
                <TableHead
                  key={column.key}
                  scope="col"
                  numeric={column.numeric}
                  data-align={alignOf(column)}
                  {...pinned(column)}
                  className={column.headerClassName}
                  style={
                    width
                      ? { width, minWidth: width }
                      : column.width
                        ? { width: column.width }
                        : undefined
                  }
                  aria-sort={
                    column.sortable
                      ? direction
                        ? direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                      : undefined
                  }
                >
                  {column.sortable ? (
                    <button
                      type="button"
                      data-slot="table-sort"
                      data-sorted={direction}
                      disabled={!ready}
                      onClick={() => {
                        const next = nextSort(sort, column.key);
                        setSort(next);
                        onSortChange?.(next);
                      }}
                    >
                      {column.label}
                      <svg viewBox="0 0 12 12" aria-hidden="true" data-slot="table-sort-arrow">
                        <path d="M6 9.5v-7m-3 3 3-3 3 3" />
                      </svg>
                    </button>
                  ) : (
                    column.label
                  )}
                  {resizableColumns ? (
                    <ResizeHandle
                      label={labels.resize(nameOf(column))}
                      onWidth={(next) =>
                        setWidths((old) => ({ ...old, [column.key]: Math.max(64, next) }))
                      }
                    />
                  ) : null}
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {state === "error"
            ? message(
                "alert",
                <>
                  <strong>{labels.failed}</strong>
                  <span>{error}</span>
                </>,
              )
            : state === "empty"
              ? message(
                  "status",
                  <>
                    <span aria-hidden="true" data-slot="table-nothing" />
                    <span>{empty ?? labels.empty}</span>
                  </>,
                )
              : state === "loading" && sorted.length === 0
                ? Array.from({ length: 4 }, (_, index) => (
                    <TableRow key={index} aria-hidden="true">
                      {selectable ? <TableCell data-select="" /> : null}
                      {columns.map((column) => (
                        <TableCell key={column.key} data-align={alignOf(column)}>
                          <span>00000000</span>
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                : sorted.map((row, index) => {
                    const key = keys[index]!;
                    const on = chosen.has(key);
                    return (
                      <TableRow
                        key={key}
                        data-state={on ? "selected" : undefined}
                        data-selectable={selectable || undefined}
                        inert={state === "loading" || undefined}
                        onClick={
                          selectable
                            ? (event) => {
                                if (!(event.target as Element).closest(PRESSED)) toggle(key);
                              }
                            : undefined
                        }
                      >
                        {selectable ? (
                          <TableCell data-select="" {...pinned()}>
                            {selectionBar ? (
                              <span aria-hidden="true" data-slot="table-row-light" />
                            ) : null}
                            <Checkbox
                              motion={motion}
                              size="sm"
                              checked={on}
                              onCheckedChange={() => toggle(key)}
                              aria-label={labels.selectRow(key)}
                            />
                          </TableCell>
                        ) : null}
                        {columns.map((column) => (
                          <TableCell
                            key={column.key}
                            numeric={column.numeric}
                            label={nameOf(column)}
                            data-align={alignOf(column)}
                            {...pinned(column)}
                            className={column.className}
                          >
                            {state === "loading" ? (
                              <span>{cell(column, row, index, key)}</span>
                            ) : (
                              cell(column, row, index, key)
                            )}
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })}
        </TableBody>
      </TableElement>
      {loading ? (
        <span role="status" data-slot="table-loading">
          {labels.loading}
        </span>
      ) : null}
    </TableFrame>
  );
}
