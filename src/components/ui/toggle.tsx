"use client";
import "./toggle.css";
import * as React from "react";
import { Toggle as Root, type ToggleState } from "@ui-sdk/react/toggle";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { useMotion } from "@/lib/animation/runtime";
import { useControlSkin } from "@/lib/control-skin";
import {
  KeyLamp,
  KeyLayers,
  KeyLegends,
  KeyWash,
  pressMarks,
  takeKey,
  useKey,
  type KeyOptions,
} from "@/lib/key";
import { cn } from "@/lib/utils";
export { ToggleIcon } from "@ui-sdk/react/toggle";
/** What says that it is on. `none` is `fill`. */
export type ToggleIndicator = "fill" | "led" | "both" | "bar" | "none";
export type ToggleOptions = Omit<KeyOptions, "color"> & {
  variant?: "default" | "outline" | "ghost";
  size?: "sm" | "default" | "lg";
  indicator?: ToggleIndicator;
  /** Pixels, for `bar`. */
  barThickness?: number;
  motion?: MotionPreference;
  /** What moves it: `gsap` for one. The nearest `AnimationProvider` by default. */
  animationEngine?: AnimationEngine;
};
export type ToggleProps = Omit<React.ComponentProps<typeof Root>, "color"> &
  ToggleOptions & {
    /** The light of an `edge` or a `ring` key, in any color. */
    color?: string;
    shape?: "square" | "circle";
    leading?: React.ReactNode;
    /** Instead of `leading` while it is on. */
    pressedLeading?: React.ReactNode;
    trailing?: React.ReactNode;
    /** Instead of the children while it is on. */
    pressedChildren?: React.ReactNode;
    faceClassName?: string;
  };
/** What a group passes on. `segment` is a part of its well, with no body of its own. */
export const ToggleGroupContext = React.createContext<
  ToggleOptions & { segment?: boolean; layout?: "cards" | "icons" }
>({});
export function Toggle(all: ToggleProps) {
  const { segment, layout, ...shared } = React.useContext(ToggleGroupContext);
  const [own, plain] = takeKey(all);
  const [passed, group] = takeKey(shared);
  const {
    variant = group.variant ?? "default",
    size = group.size,
    indicator = group.indicator,
    barThickness = group.barThickness,
    motion = group.motion,
    animationEngine = group.animationEngine,
    ref,
    shape = layout === "icons" ? "square" : undefined,
    leading,
    pressedLeading,
    trailing,
    pressedChildren,
    faceClassName,
    children,
    className,
    style,
    ...props
  } = plain;
  const options: KeyOptions = { ...passed, ...own };
  const skin = useControlSkin(options.skin);
  const { motionStyle } = useMotion(motion);
  const { root } = useEngineTransitions(animationEngine, ref);
  const drawn = useKey({ ...options, variant });
  // In the well of a group only a real switch keeps its body.
  const key = segment && !drawn?.cap ? null : drawn;
  const says = indicator === "none" ? "fill" : indicator;
  const { led, legend2 } = options;
  const content = (state: ToggleState) => (
    <>
      {state.pressed && pressedLeading !== undefined ? pressedLeading : leading}
      {state.pressed && pressedChildren !== undefined
        ? pressedChildren
        : typeof children === "function"
          ? children(state)
          : children}
      {trailing}
    </>
  );
  const marks = (
    <>
      {(says === "led" || says === "both") && <span aria-hidden="true" data-slot="toggle-led" />}
      {says === "bar" && <span aria-hidden="true" data-slot="key-bar" />}
    </>
  );
  const bar = barThickness && ({ "--key-bar-size": `${barThickness}px` } as React.CSSProperties);
  const look = {
    "data-variant": variant,
    "data-size": size ?? (key ? "default" : undefined),
    "data-indicator": says,
    "data-shape": shape,
    "data-layout": layout,
  };
  if (!key)
    return (
      <Root
        {...props}
        {...root}
        {...(all.variant || group.variant || size || says || shape || layout ? look : undefined)}
        data-segment={segment && skin !== "flat" ? "" : undefined}
        className={className}
        style={
          bar || motion !== undefined ? withMotionStyle({ ...motionStyle, ...bar }, style) : style
        }
      >
        {marks.props.children.some(Boolean) ||
        leading !== undefined ||
        trailing !== undefined ||
        pressedLeading !== undefined ||
        pressedChildren !== undefined
          ? (state) => (
              <>
                {content(state)}
                {marks}
              </>
            )
          : children}
      </Root>
    );
  return (
    <Root
      {...props}
      {...root}
      {...key.attributes}
      {...look}
      data-radius={options.radius}
      className={
        typeof className === "function"
          ? (state) => cn("tk-key", className(state))
          : cn("tk-key", className)
      }
      style={withMotionStyle({ ...motionStyle, ...key.style, ...bar }, style)}
      onKeyDown={(event) => {
        pressMarks.onKeyDown(event);
        props.onKeyDown?.(event);
      }}
      onKeyUp={(event) => {
        pressMarks.onKeyUp(event);
        props.onKeyUp?.(event);
      }}
      onBlur={(event) => {
        pressMarks.onBlur(event);
        props.onBlur?.(event);
      }}
    >
      {(state) => (
        <>
          {key.cap ? <KeyWash led={led} /> : <KeyLayers wall={key.wall} led={led} />}
          <span data-slot="key-content" className={faceClassName}>
            {led && <KeyLamp led={led} />}
            <KeyLegends mode={key.legend} legend2={legend2}>
              {content(state)}
            </KeyLegends>
          </span>
          {marks}
        </>
      )}
    </Root>
  );
}
