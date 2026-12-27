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
};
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
  const col = columns.find((c) => c.id === order.by),
    collator = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
  const found = rows.filter((row) =>
    columns.some((c) =>
      String(c.value(row))
        .toLocaleLowerCase(locale)
        .includes(query.trim().toLocaleLowerCase(locale)),
    ),
  );
  if (col)
    found.sort((a, b) => {
      const x = col.value(a),
        y = col.value(b);
      return (
        (order.desc ? -1 : 1) *
        (typeof x === "number" && typeof y === "number"
          ? x - y
          : collator.compare(String(x), String(y)))
      );
    });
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
                  <span aria-hidden="true">{c === col ? (order.desc ? " ↓" : " ↑") : " ↕"}</span>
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
                  <TableCell key={c.id}>{c.render ? c.render(r) : c.value(r)}</TableCell>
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
          ‹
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
          ›
        </button>
      </div>
    </div>
  );
}
