"use client";
import "./data-table.css";
import * as React from "react";
import { Table, TableBody, TableHeader, TableHead, TableRow, TableCell } from "./table";
import { Input } from "./input";
type Column<T> = {
  id: string;
  label: string;
  value: (row: T) => string | number;
  render?: (row: T) => React.ReactNode;
  /** Aligned as numbers. Without it, a column of plain numbers already is. */
  numeric?: boolean;
};
function Arrow({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  label,
  searchLabel = "Search",
  empty = "No results",
  pageSize = 10,
  previousLabel = "Previous",
  nextLabel = "Next",
  locale,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => React.Key;
  label: string;
  searchLabel?: string;
  empty?: React.ReactNode;
  previousLabel?: string;
  nextLabel?: string;
  pageSize?: number;
  locale?: string;
}) {
  const [order, sort] = React.useState({ by: "", desc: false }),
    [query, filter] = React.useState(""),
    [page, go] = React.useState(0);
  const col = columns.find((c) => c.id === order.by);
  const found = React.useMemo(() => {
    const collator = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
    const needle = query.trim().toLocaleLowerCase(locale);
    const next = rows.filter((row) =>
      columns.some((c) => String(c.value(row)).toLocaleLowerCase(locale).includes(needle)),
    );
    if (col)
      next.sort((a, b) => {
        const x = col.value(a),
          y = col.value(b);
        return (
          (order.desc ? -1 : 1) *
          (typeof x === "number" && typeof y === "number"
            ? x - y
            : collator.compare(String(x), String(y)))
        );
      });
    return next;
  }, [rows, columns, col, order.desc, query, locale]);
  const first = rows[0],
    numeric = (c: Column<T>) =>
      c.numeric ?? (!c.render && first !== undefined && typeof c.value(first) === "number");
  const size = Math.max(1, Math.floor(pageSize)),
    last = Math.max(0, Math.ceil(found.length / size) - 1),
    index = Math.min(page, last);
  return (
    <div data-slot="data-table">
      <Input
        aria-label={searchLabel}
        placeholder={searchLabel}
        value={query}
        onChange={(e) => {
          filter(e.target.value);
          go(0);
        }}
      />
      <Table aria-label={label}>
        <TableHeader>
          <TableRow>
            {columns.map((c) => (
              <TableHead
                key={c.id}
                numeric={numeric(c)}
                aria-sort={c === col ? (order.desc ? "descending" : "ascending") : undefined}
              >
                <button
                  type="button"
                  onClick={() => {
                    sort({ by: c.id, desc: c === col && !order.desc });
                    go(0);
                  }}
                >
                  {c.label}
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M8 13V3M4 7l4-4 4 4" />
                  </svg>
                </button>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {found.length ? (
            found.slice(index * size, (index + 1) * size).map((r) => (
              <TableRow key={rowKey(r)}>
                {columns.map((c) => (
                  <TableCell key={c.id} numeric={numeric(c)}>
                    {c.render ? c.render(r) : c.value(r)}
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={columns.length}>{empty}</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <div data-slot="data-pages">
        <button
          type="button"
          aria-label={previousLabel}
          disabled={!index}
          onClick={() => go(index - 1)}
        >
          <Arrow d="m10 3.5-4.5 4.5 4.5 4.5" />
        </button>
        <output>
          {found.length ? index + 1 : 0} / {found.length ? last + 1 : 0}
        </output>
        <button
          type="button"
          aria-label={nextLabel}
          disabled={index >= last}
          onClick={() => go(index + 1)}
        >
          <Arrow d="m6 3.5 4.5 4.5L6 12.5" />
        </button>
      </div>
    </div>
  );
}
