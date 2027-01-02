import "./stat.css";
import * as React from "react";
import { SwapText } from "./swap-text";

/** Numbers in a row. When there is no room for all, they go two by two and none is left alone. */
export function StatGroup({ children, style, ...props }: React.ComponentProps<"div">) {
  const stats = React.Children.toArray(children);
  // The longest number sets the size of all, so they read as one row.
  const longest = Math.max(
    0,
    ...stats.map((stat) => {
      const value = React.isValidElement<{ value?: unknown }>(stat) && stat.props.value;
      return typeof value === "string" ? value.length : 0;
    }),
  );
  return (
    <div {...props} data-slot="stat-group">
      <div
        data-slot="stat-row"
        style={
          {
            "--stats": Math.max(1, stats.length),
            ...(longest && { "--stats-length": longest }),
            ...style,
          } as React.CSSProperties
        }
      >
        {children}
      </div>
    </div>
  );
}

export type StatProps = Omit<React.ComponentProps<"div">, "children"> & {
  label: React.ReactNode;
  /** With its unit. The words that do not change stay still. */
  value: string;
  /** A change, a comparison or anything short below the number. */
  note?: React.ReactNode;
  /** A small drawing beside the note. */
  media?: React.ReactNode;
  /** A mark before the label, the same as in a drawing nearby. */
  color?: string;
  /** Without a plate, for a card that is already there. */
  plain?: boolean;
  /** The number is on its way: its place is kept. */
  loading?: boolean;
  onClick?: React.MouseEventHandler<HTMLElement>;
};

/** One number with its name. With `onClick` it is a button. */
export function Stat({
  label,
  value,
  note,
  media,
  color,
  plain,
  loading,
  onClick,
  style,
  ...props
}: StatProps) {
  const Root = (onClick ? "button" : "div") as "div";
  return (
    <Root
      {...props}
      {...(onClick && { type: "button", onClick })}
      data-slot="stat"
      data-plain={plain || undefined}
      aria-busy={loading || undefined}
      style={{ "--stat-length": value.length, ...style } as React.CSSProperties}
    >
      <span data-slot="stat-label" title={typeof label === "string" ? label : undefined}>
        {color && <i aria-hidden="true" style={{ background: color }} />}
        <span>{label}</span>
      </span>
      <SwapText data-slot="stat-value">{value}</SwapText>
      {note !== undefined && <span data-slot="stat-note">{note}</span>}
      {media && <span data-slot="stat-media">{media}</span>}
    </Root>
  );
}

/** Up or down, and if that is good. The words have to say it too. */
export function StatChange({
  direction,
  tone = "neutral",
  children,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & {
  direction: "up" | "down" | "same";
  tone?: "good" | "bad" | "neutral";
  children: string;
}) {
  return (
    <span {...props} data-slot="stat-change" data-direction={direction} data-tone={tone}>
      <SwapText>{children}</SwapText>
    </span>
  );
}
