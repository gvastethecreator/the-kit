import "./data-state.css";
import * as React from "react";

export interface DataStateProps {
  /** The data is on its way. What was there stays, quieter, and with nothing yet its shape is drawn. */
  loading?: boolean;
  /** What to say when there is no data. */
  empty?: React.ReactNode;
}

/** The data of a drawing, or its shape while nothing came yet. */
export function useDataState<Item>(
  items: readonly Item[],
  loading: boolean | undefined,
  shape: readonly Item[],
) {
  const waiting = Boolean(loading) && items.length === 0;
  return {
    /** Nothing came yet: what is drawn is only the shape. */
    waiting,
    shown: waiting ? shape : items,
    state: {
      "aria-busy": loading || undefined,
      "data-state": waiting ? "waiting" : loading ? "loading" : undefined,
    },
  };
}

export function DataEmpty({ children }: { children: React.ReactNode }) {
  return <p data-slot="data-empty">{children}</p>;
}
