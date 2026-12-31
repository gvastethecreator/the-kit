"use client";
import "./toggle-group.css";
import * as React from "react";
import { ToggleGroup as Root } from "@ui-sdk/react/toggle";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import { useMotion } from "@/lib/animation/runtime";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { useControlSkin } from "@/lib/control-skin";
import { takeKey, type KeyAppearance, type KeyOptions } from "@/lib/key";
import { ToggleGroupContext, type ToggleOptions } from "./toggle";
export { Toggle as ToggleGroupItem } from "./toggle";
type Layout = "segmented" | "buttons" | "cards" | "icons";
const LAYOUTS: readonly unknown[] = ["segmented", "buttons", "cards", "icons"];
export type ToggleGroupProps<T extends string = string> = Omit<
  React.ComponentProps<typeof Root<T>>,
  "color"
> &
  Omit<ToggleOptions, "appearance"> & {
    /** How the group is laid out, or the switch that each one is. */
    appearance?: KeyAppearance | Layout;
    keyAppearance?: KeyAppearance;
    /** `false` sets them apart, with no well. */
    attached?: boolean;
    /** One is always on. The same as `deselectable={false}`. */
    required?: boolean;
  };
export function ToggleGroup<T extends string = string>(all: ToggleGroupProps<T>) {
  const { appearance, ...others } = all;
  const layout = LAYOUTS.includes(appearance) ? (appearance as Layout) : undefined;
  const [key, plain] = takeKey(others as Omit<typeof others, "color"> & KeyOptions);
  const {
    variant,
    size,
    indicator,
    barThickness,
    motion,
    animationEngine,
    ref,
    keyAppearance = layout ? undefined : (appearance as KeyAppearance | undefined),
    attached = !layout || layout === "segmented",
    required,
    deselectable = required ? false : undefined,
    style,
    ...props
  } = plain;
  const skin = useControlSkin(key.skin);
  const { motionStyle } = useMotion(motion);
  const { root } = useEngineTransitions(animationEngine, ref);
  const machined = skin !== "flat";
  const shared = {
    ...key,
    appearance: keyAppearance,
    variant,
    size,
    indicator,
    barThickness,
    motion,
    animationEngine,
    segment: attached,
    layout: layout === "cards" || layout === "icons" ? layout : undefined,
  };
  return (
    <ToggleGroupContext.Provider value={shared}>
      <Root<T>
        {...(props as React.ComponentProps<typeof Root<T>>)}
        {...root}
        deselectable={deselectable}
        data-machined={machined ? "" : undefined}
        data-skin={machined ? skin : undefined}
        data-variant={variant}
        data-size={size}
        data-attached={attached ? undefined : "false"}
        data-multiple={props.multiple ? "" : undefined}
        style={machined || motion !== undefined ? withMotionStyle(motionStyle, style) : style}
      />
    </ToggleGroupContext.Provider>
  );
}
