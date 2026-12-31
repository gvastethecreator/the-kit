"use client";
import "./button-group.css";
import * as React from "react";
import { ButtonGroupContext, type ButtonProps } from "@/components/ui/button";
import { Slot } from "@/components/ui/slot";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { useMotion } from "@/lib/animation/runtime";
import { useComposedRefs } from "@/lib/compose-refs";
import { useControlSkin } from "@/lib/control-skin";
/** What the buttons inside share, unless one says another thing for itself. */
type Shared = Pick<
  ButtonProps,
  | "variant"
  | "size"
  | "skin"
  | "appearance"
  | "keyStyle"
  | "surface"
  | "travel"
  | "light"
  | "lens"
  | "tone"
>;
export type ButtonGroupProps = React.ComponentProps<"div"> &
  Shared & {
    orientation?: "horizontal" | "vertical";
    /** `false` sets them apart. */
    attached?: boolean;
    motion?: MotionPreference;
    /** What moves it and its buttons: `gsap` for one. The nearest `AnimationProvider` by default. */
    animationEngine?: AnimationEngine;
  };
const ON =
  ':scope > :is([aria-pressed="true"], [data-pressed], [aria-current]:not([aria-current="false"]))';
export function ButtonGroup({
  orientation = "horizontal",
  attached = true,
  variant,
  size,
  skin: ownSkin,
  appearance,
  keyStyle,
  surface,
  travel,
  light,
  lens,
  tone,
  motion,
  animationEngine,
  style,
  ref,
  ...props
}: ButtonGroupProps) {
  const skin = useControlSkin(ownSkin);
  const { motion: timing, motionStyle } = useMotion(motion);
  const still = timing.config.reducedMotion;
  const keys =
    skin !== "flat" ||
    [appearance, keyStyle, surface, travel].some((option) => option !== undefined);
  const group = React.useRef<HTMLDivElement>(null);
  const { root, drive } = useEngineTransitions(animationEngine, useComposedRefs(group, ref));
  const shared = React.useMemo(
    () => ({
      variant,
      size,
      skin: ownSkin,
      appearance,
      keyStyle,
      surface,
      travel,
      light,
      lens,
      tone,
      motion,
      animationEngine,
    }),
    [
      variant,
      size,
      ownSkin,
      appearance,
      keyStyle,
      surface,
      travel,
      light,
      lens,
      tone,
      motion,
      animationEngine,
    ],
  );
  // The key that comes on arrives from the side of the one that goes off.
  React.useEffect(() => {
    const box = group.current;
    if (!box || !keys || still) return;
    let on = box.querySelector<HTMLElement>(ON);
    const observer = new MutationObserver(() => {
      const next = box.querySelector<HTMLElement>(ON);
      const last = on;
      if (next === last) return;
      on = next;
      if (!next || !last?.isConnected) return;
      const down = orientation === "vertical";
      const side = Math.sign(
        down ? last.offsetTop - next.offsetTop : last.offsetLeft - next.offsetLeft,
      );
      drive(
        next.animate(
          {
            transform: [`translate${down ? "Y" : "X"}(${side * 3}px) scale(0.96)`, "none"],
          },
          { duration: 160, easing: "cubic-bezier(0.34, 1.4, 0.64, 1)" },
        ),
      );
    });
    observer.observe(box, {
      subtree: true,
      childList: true,
      attributeFilter: ["aria-pressed", "data-pressed", "aria-current"],
    });
    return () => observer.disconnect();
  }, [keys, still, orientation, drive]);
  return (
    <ButtonGroupContext.Provider value={shared}>
      <div
        role="group"
        data-slot="button-group"
        data-orientation={orientation}
        data-attached={attached ? undefined : "false"}
        data-size={size}
        data-machined={keys ? "" : undefined}
        {...props}
        {...root}
        style={keys || motion !== undefined ? withMotionStyle(motionStyle, style) : style}
      />
    </ButtonGroupContext.Provider>
  );
}
export function ButtonGroupText({
  asChild,
  size,
  ...props
}: React.ComponentProps<"span"> & { asChild?: boolean; size?: ButtonProps["size"] }) {
  const group = React.useContext(ButtonGroupContext);
  const Comp = asChild ? Slot : "span";
  return (
    <Comp
      data-slot="button-group-text"
      data-size={size ?? group.size ?? undefined}
      data-key-style={group.keyStyle}
      {...props}
    />
  );
}
export function ButtonGroupSeparator(props: React.ComponentProps<"span">) {
  return <span aria-hidden="true" data-slot="button-group-separator" {...props} />;
}
