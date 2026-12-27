import type * as React from "react";
export function withMotionStyle<Style>(
  motionStyle: React.CSSProperties | undefined,
  style: Style,
): Style {
  if (!motionStyle) return style;
  if (typeof style === "function") {
    return ((state: unknown) => ({ ...motionStyle, ...style(state) })) as Style;
  }
  return { ...motionStyle, ...(style as React.CSSProperties | undefined) } as Style;
}
