"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
type Side = "top" | "bottom" | "left" | "right" | "start" | "end";
type SideOption = Side | "inline-start" | "inline-end";
type Align = "start" | "center" | "end";
const StaticAnchorContext = React.createContext<string | null>(null);
const StaticPopupContext = React.createContext(false);
const KEEP_HTML = { __html: "" };
export function useInStaticPopup() {
  return React.useContext(StaticPopupContext);
}
export function StaticPopupAnchor({
  active,
  children,
}: {
  active: boolean;
  children: React.ReactNode;
}) {
  const id = React.useId();
  const name = active ? `--static-popup-${id.replace(/[^\w-]/g, "")}` : null;
  return <StaticAnchorContext.Provider value={name}>{children}</StaticAnchorContext.Provider>;
}
export function useStaticFrame() {
  return React.useContext(StaticAnchorContext) !== null;
}
export function useStaticTrigger<S>(style: S): {
  style: S;
  "data-open"?: "";
} {
  const name = React.useContext(StaticAnchorContext);
  if (!name || typeof style === "function") return { style };
  return {
    style: { ...(style as React.CSSProperties | undefined), anchorName: name } as S,
    "data-open": "",
  };
}
export function StaticButton({
  render,
  className,
  children,
  "aria-pressed": pressed,
  "aria-label": label,
}: {
  render?: unknown;
  className?: unknown;
  children?: unknown;
  "aria-pressed"?: React.AriaAttributes["aria-pressed"];
  "aria-label"?: string;
}) {
  if (React.isValidElement<{ children?: React.ReactNode }>(render)) {
    return children === undefined
      ? render
      : React.cloneElement(render, { children: children as React.ReactNode });
  }
  return (
    <button
      type="button"
      className={typeof className === "string" ? className : undefined}
      aria-pressed={pressed}
      aria-label={label}
    >
      {children as React.ReactNode}
    </button>
  );
}
export function staticClass(className: unknown) {
  return typeof className === "string" ? className : undefined;
}
const COLLISION_PADDING = 5;
const SIDE_MARGIN: Record<Side, string> = {
  bottom: "marginTop",
  top: "marginBottom",
  left: "marginRight",
  right: "marginLeft",
  start: "marginInlineEnd",
  end: "marginInlineStart",
};
export function StaticPopupFrame({
  side: sideOption = "bottom",
  align = "center",
  sideOffset: sideOffsetProp,
  alignOffset: alignOffsetProp,
  matchAnchorWidth = false,
  className,
  children,
}: {
  side?: SideOption;
  align?: Align;
  sideOffset?: unknown;
  alignOffset?: unknown;
  matchAnchorWidth?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const anchor = React.useContext(StaticAnchorContext);
  const sideOffset = typeof sideOffsetProp === "number" ? sideOffsetProp : 0;
  const alignOffset = typeof alignOffsetProp === "number" ? alignOffsetProp : 0;
  const side = sideOption.replace("inline-", "") as Side;
  const block = side === "top" || side === "bottom";
  const place = side === "start" || side === "end" ? `self-x-${side}` : side;
  const axis = block ? "Inline" : "Block";
  const [area, margin] =
    align === "center"
      ? [place, { [`margin${axis}`]: COLLISION_PADDING }]
      : align === "start"
        ? [`${place} span-self-${block ? "x" : "y"}-end`, { [`margin${axis}Start`]: alignOffset }]
        : [`${place} span-self-${block ? "x" : "y"}-start`, { [`margin${axis}End`]: alignOffset }];
  const style: Record<string, unknown> = {
    positionAnchor: anchor ?? undefined,
    positionArea: area,
    ...margin,
    [SIDE_MARGIN[side]]: sideOffset,
    ...(matchAnchorWidth ? { minWidth: "anchor-size(width)" } : {}),
    "--available-width": "100vw",
    "--available-height": "100dvh",
  };
  const frame = {
    "data-slot": "popup-static",
    inert: true,
    "aria-hidden": true,
    className: cn("fixed z-(--layer-popup) hidden supports-[anchor-name:--a]:block", className),
    style: style as React.CSSProperties,
  } as const;
  if (typeof window === "undefined") {
    return (
      <div {...frame}>
        <StaticPopupContext.Provider value>{children}</StaticPopupContext.Provider>
      </div>
    );
  }
  return <div {...frame} suppressHydrationWarning dangerouslySetInnerHTML={KEEP_HTML} />;
}
