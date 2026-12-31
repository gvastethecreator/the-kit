"use client";
import "@/lib/material.css";
import "./table.css";
import * as React from "react";
import { useSurfaceSkin } from "@/lib/content-skin";
import { InteractiveTable, type InteractiveTableProps } from "@/lib/table-data";
import { TableElement, TableFrame, tableVariants, type TableBaseProps } from "@/lib/table-parts";
import { cn } from "@/lib/utils";
export {
  TABLE_STACK_BELOW,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  tableContainerVariants,
  tableVariants,
  type TableLayout,
} from "@/lib/table-parts";
export type { TableColumn, TableLabels, TableSort } from "@/lib/table-data";

export type StaticTableProps = TableBaseProps & {
  interactive?: false;
  children?: React.ReactNode;
};
/** With `interactive` it takes `columns` and `rows`, and it sorts, selects and edits them. */
export type TableProps<T extends object = Record<string, unknown>> =
  | StaticTableProps
  | InteractiveTableProps<T>;

export function Table<T extends object = Record<string, unknown>>(props: TableProps<T>) {
  if (props.interactive) return <InteractiveTable<T> {...props} />;
  return <StaticTable {...props} />;
}
function StaticTable(props: StaticTableProps) {
  const {
    className,
    containerClassName,
    variant = "default",
    density = "default",
    stickyHeader = false,
    layout = "table",
    interactive: _interactive,
    skin: skinProp,
    animationEngine,
    motion,
    ...tableProps
  } = props;
  const skin = useSurfaceSkin(skinProp);
  return (
    <TableFrame
      variant={variant}
      skin={skin}
      animationEngine={animationEngine}
      motion={motion}
      layout={layout}
      containerClassName={containerClassName}
    >
      <TableElement
        data-slot="table"
        data-density={density}
        data-sticky-header={stickyHeader || undefined}
        className={cn(tableVariants({ density }), className)}
        {...tableProps}
      />
    </TableFrame>
  );
}
