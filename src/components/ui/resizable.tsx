"use client";
import "@/lib/material.css";
import "./resizable.css";
import * as React from "react";
import {
  createResizableController,
  Resizable,
  ResizableHandle as Handle,
  ResizablePanel,
} from "@ui-sdk/react/resizable";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import { announce } from "@/lib/announce";
import { useComposedRefs } from "@/lib/compose-refs";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";
export { createResizableController, ResizablePanel };

type Controller = ReturnType<typeof createResizableController>;
interface GroupContextValue {
  controller?: Controller;
  skin?: "instrument";
  readOnly: boolean;
  disabled: boolean;
  clickSteps: boolean;
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
}
const GroupContext = React.createContext<GroupContextValue>({
  readOnly: false,
  disabled: false,
  clickSteps: false,
});

export type ResizablePanelGroupProps = React.ComponentProps<typeof Resizable> & {
  /** `flat` is the look of the-kit. In `instrument` a line splits the panels, and lights in the hand. */
  skin?: ControlSkin;
  variant?: "default" | "panel" | "outlined";
  /** The handles take the focus and do not move. */
  readOnly?: boolean;
  /** A click, Enter or Space on a handle takes the split to its next place. Each skin has its own. */
  clickSteps?: boolean;
  /** For all its handles. The one of a handle wins. */
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
};
export function ResizablePanelGroup({
  skin: ownSkin,
  variant,
  readOnly = false,
  clickSteps,
  animationEngine,
  motion,
  controller,
  disabled = false,
  onLayoutChange,
  ...props
}: ResizablePanelGroupProps) {
  const chosen = useControlSkin(ownSkin);
  const skin = chosen === "instrument" ? chosen : undefined;
  const [own] = React.useState(createResizableController);
  const steps = clickSteps ?? Boolean(skin);
  const context = React.useMemo(
    () => ({
      controller: controller ?? own,
      skin,
      readOnly,
      disabled,
      clickSteps: steps,
      animationEngine,
      motion,
    }),
    [controller, own, skin, readOnly, disabled, steps, animationEngine, motion],
  );
  return (
    <GroupContext.Provider value={context}>
      <Resizable
        {...props}
        controller={controller ?? own}
        disabled={disabled}
        onLayoutChange={(layout, details) => {
          if (readOnly && details.reason !== "imperative") details.cancel();
          else onLayoutChange?.(layout, details);
        }}
        data-skin={skin}
        data-machined={skin ? "" : undefined}
        data-variant={variant}
        data-readonly={readOnly ? "" : undefined}
      />
    </GroupContext.Provider>
  );
}

/** Where a click takes a split: the next of these shares. */
const STOPS = [1 / 3, 1 / 2, 2 / 3];
/** How far a press can move and still be a click. */
const SLOP = 4;

export type ResizableHandleProps = React.ComponentProps<typeof Handle> & {
  /** Only the line, a line with a grip, or a gap. */
  appearance?: "line" | "grip" | "gap";
  /** The same as `appearance="grip"`. */
  withHandle?: boolean;
  variant?: "default" | "subtle" | "strong";
  gripClassName?: string;
  /** A click, Enter or Space closes the panel at that side, or opens it as it was. */
  collapse?: {
    side: "before" | "after";
    /** The size it closes to, in percent. */
    size?: number;
    labels?: { collapsed?: string; expanded?: string };
  };
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
};
export function ResizableHandle({
  appearance: ownAppearance,
  withHandle = false,
  variant,
  gripClassName,
  collapse,
  animationEngine,
  motion,
  children,
  style,
  ref,
  onKeyDownCapture,
  onPointerDown,
  onClick,
  onDoubleClick,
  ...props
}: ResizableHandleProps) {
  const group = React.useContext(GroupContext);
  const handle = React.useRef<HTMLDivElement>(null);
  const ownMotion = motion ?? group.motion;
  const { motionStyle } = useMotion(ownMotion);
  const { root } = useEngineTransitions<HTMLDivElement>(
    animationEngine ?? group.animationEngine,
    useComposedRefs(ref as React.Ref<HTMLDivElement>, handle),
  );
  const appearance =
    ownAppearance ?? (withHandle ? "grip" : group.skin || variant ? "line" : undefined);
  const pressed = React.useRef<{ x: number; y: number; layout: string } | null>(null);
  const restore = React.useRef<number | null>(null);
  const acts =
    (collapse || group.clickSteps) && !group.readOnly && !group.disabled && !props.disabled;

  const activate = () => {
    const { controller } = group;
    const element = handle.current;
    if (!controller || !element) return;
    const panels = [
      ...(element.parentElement?.querySelectorAll(':scope > [data-slot="resizable-panel"]') ?? []),
    ];
    const before = panels.indexOf(element.previousElementSibling!);
    const after = panels.indexOf(element.nextElementSibling!);
    if (before < 0 || after < 0) return;
    const layout = controller.getLayout();
    const total = layout[before]! + layout[after]!;
    const set = (first: number) =>
      controller.setLayout(
        layout.map((size, index) =>
          index === before ? first : index === after ? total - first : size,
        ),
      );
    if (!collapse) {
      const now = layout[before]! / total;
      const next = STOPS.findIndex((stop) => stop > now + 0.01);
      // The ones that the limits of the panels do not let are not a place.
      for (let turn = 0; turn < STOPS.length; turn += 1) {
        set(total * STOPS[((next < 0 ? 0 : next) + turn) % STOPS.length]!);
        if (Math.abs(controller.getLayout()[before]! - layout[before]!) >= 1) return;
      }
      return;
    }
    const at = collapse.side === "before" ? before : after;
    const edge = collapse.size ?? 0;
    const closed = Math.abs(layout[at]! - edge) < 0.1;
    if (closed) {
      const size = restore.current ?? total / 2;
      if (!controller.isCollapsed(at) || !controller.expand(at) || restore.current !== null)
        set(at === before ? size : total - size);
    } else {
      restore.current = layout[at]!;
      if (!controller.collapse(at)) set(at === before ? edge : total - edge);
    }
    const labels = { collapsed: "Collapsed", expanded: "Expanded", ...collapse.labels };
    announce(closed ? labels.expanded : labels.collapsed);
  };

  return (
    <Handle
      {...props}
      {...root}
      data-appearance={appearance}
      data-variant={variant}
      data-clicks={acts ? "" : undefined}
      aria-readonly={group.readOnly || undefined}
      style={
        ownMotion === undefined || typeof style === "function"
          ? style
          : { ...motionStyle, ...style }
      }
      onKeyDownCapture={(event) => {
        onKeyDownCapture?.(event);
        if (!acts || event.defaultPrevented || event.target !== event.currentTarget) return;
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) activate();
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        pressed.current = {
          x: event.clientX,
          y: event.clientY,
          layout: String(group.controller?.getLayout()),
        };
      }}
      onClick={(event) => {
        onClick?.(event);
        const press = pressed.current;
        pressed.current = null;
        if (!acts || event.defaultPrevented || !press) return;
        const still = Math.hypot(event.clientX - press.x, event.clientY - press.y) < SLOP;
        if (still && press.layout === String(group.controller?.getLayout())) activate();
      }}
      onDoubleClick={(event) => {
        onDoubleClick?.(event);
        // Both clicks have already done it.
        if (acts) event.preventDefault();
      }}
    >
      {appearance === "grip"
        ? (children ?? (
            <span data-slot="resizable-handle-grip" aria-hidden="true" className={gripClassName}>
              <span data-slot="resizable-handle-lamp" />
              <i />
              <i />
              <i />
            </span>
          ))
        : children}
    </Handle>
  );
}
