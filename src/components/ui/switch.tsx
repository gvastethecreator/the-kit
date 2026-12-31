"use client";
import "./switch.css";
import * as React from "react";
import {
  Switch as SwitchPrimitive,
  SwitchThumb as SwitchThumbPrimitive,
  type SwitchState,
} from "@ui-sdk/react/switch";
import { useComposedRefs } from "@/lib/compose-refs";
import { useFieldControl } from "@ui-sdk/react/field";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { useMotion } from "@/lib/animation/runtime";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";
import { SwitchLeds, SwitchWell } from "@/lib/skin-switch";
/** `track` slides. The others are the switches of a device. */
export type SwitchAppearance = "track" | "lever" | "rocker" | "slide" | "key";
/** What says that it is on. */
export type SwitchIndicator = "fill" | "led" | "both";
export type SwitchLed = boolean | "on" | "off" | "both";
export type SwitchLedTone = "signal" | "success" | "warning" | "destructive" | "info";
const switchVariants = cva("tk-switch", {
  variants: {
    size: { sm: "tk-sm", default: "", lg: "tk-lg" },
    variant: { default: "", outline: "tk-outline", soft: "tk-soft" },
  },
});
const SwitchLabelContext = React.createContext<string | undefined>(undefined);
function SwitchLabel({ id, children, ...props }: React.ComponentProps<"label">) {
  const generatedId = React.useId();
  const labelId = id ?? generatedId;
  const nodes = React.Children.toArray(children);
  const hasDirectSwitch = nodes.some((node) => React.isValidElement(node) && node.type === Switch);
  if (!hasDirectSwitch) {
    return (
      <SwitchLabelContext.Provider value={labelId}>
        <label data-slot="switch-label" id={labelId} {...props}>
          {children}
        </label>
      </SwitchLabelContext.Provider>
    );
  }
  const textIds: string[] = [];
  const content: React.ReactNode[] = [];
  let run: React.ReactNode[] = [];
  const closeRun = () => {
    if (run.length === 0) return;
    const textId = `${labelId}-text-${textIds.length}`;
    textIds.push(textId);
    content.push(
      <span key={textId} id={textId} data-slot="switch-label-text" className="contents">
        {run}
      </span>,
    );
    run = [];
  };
  for (const node of nodes) {
    if (React.isValidElement(node) && node.type === Switch) {
      closeRun();
      content.push(node);
    } else {
      run.push(node);
    }
  }
  closeRun();
  return (
    <SwitchLabelContext.Provider value={textIds.length > 0 ? textIds.join(" ") : labelId}>
      <label data-slot="switch-label" id={labelId} {...props}>
        {content}
      </label>
    </SwitchLabelContext.Provider>
  );
}
function Switch({
  className,
  size = "default",
  variant = "default",
  indicator,
  appearance = "track",
  skin: ownSkin,
  led,
  offLedTone = "warning",
  labels,
  labelsClassName,
  motion,
  animationEngine,
  thumbClassName,
  thumbStyle,
  thumbContent,
  trackContent,
  uncheckedValue,
  inputRef,
  pending,
  ref,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive> & {
  size?: "sm" | "default" | "lg";
  uncheckedValue?: string;
  pending?: boolean;
  inputRef?: React.Ref<HTMLInputElement>;
  /** `flat` is the look of the-kit. */
  skin?: ControlSkin;
  appearance?: SwitchAppearance;
  indicator?: SwitchIndicator;
  /** A light for on, for off or for both. It wins over `indicator`. */
  led?: SwitchLed;
  offLedTone?: SwitchLedTone;
  labels?: { on: string; off: string };
  labelsClassName?: string;
  motion?: MotionPreference;
  /** What moves it: `gsap` for one. The nearest `AnimationProvider` by default. */
  animationEngine?: AnimationEngine;
  thumbClassName?: string;
  thumbStyle?: React.CSSProperties;
  thumbContent?: React.ReactNode | ((state: SwitchState) => React.ReactNode);
  trackContent?: React.ReactNode;
} & VariantProps<typeof switchVariants>) {
  const { motionStyle } = useMotion(motion);
  const skin = useControlSkin(ownSkin);
  const device = appearance !== "track";
  const machined = device || skin !== "flat";
  const field = useFieldControl();
  const formName = props.name ?? field?.name;
  const rootRef = React.useRef<HTMLButtonElement>(null);
  const { root } = useEngineTransitions(animationEngine, useComposedRefs(ref, rootRef));
  const drag = React.useRef<{ x: number; id: number } | null>(null);
  const cancelClick = React.useRef(false);
  function finish(e: React.PointerEvent<HTMLButtonElement>) {
    const start = drag.current;
    drag.current = null;
    if (!start || start.id !== e.pointerId || pending || props.readOnly || props.disabled) return;
    const el = e.currentTarget,
      delta = e.clientX - start.x;
    el.style.removeProperty("--drag");
    if (e.defaultPrevented || Math.abs(delta) < 5) return;
    const desired = (getComputedStyle(el).direction === "rtl" ? -delta : delta) > 0;
    cancelClick.current = desired === (el.getAttribute("aria-checked") === "true");
  }
  React.useImperativeHandle(
    inputRef,
    () => rootRef.current?.nextElementSibling as HTMLInputElement,
    [],
  );
  const labelId = React.useContext(SwitchLabelContext);
  const resolvedVariant = variant ?? "default";
  const says = indicator ?? (machined && resolvedVariant === "outline" ? "led" : "fill");
  const lamps = led ?? (says === "fill" ? false : "on");
  const primitive = (
    <SwitchPrimitive
      {...root}
      data-size={size}
      data-variant={resolvedVariant}
      data-pending={pending ? "" : undefined}
      aria-busy={pending || undefined}
      aria-labelledby={props["aria-label"] ? undefined : labelId}
      data-machined={machined ? "" : undefined}
      data-skin={machined ? skin : undefined}
      data-appearance={machined ? appearance : undefined}
      data-indicator={machined || indicator ? says : undefined}
      className={cn(machined ? "tk-throw" : switchVariants({ variant, size }), className)}
      {...props}
      onPointerDown={(e) => {
        props.onPointerDown?.(e);
        cancelClick.current = false;
        if (
          e.defaultPrevented ||
          !e.isPrimary ||
          e.button !== 0 ||
          pending ||
          props.readOnly ||
          props.disabled ||
          device
        )
          return;
        drag.current = { x: e.clientX, id: e.pointerId };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        props.onPointerMove?.(e);
        if (drag.current?.id !== e.pointerId || e.defaultPrevented) return;
        const el = e.currentTarget;
        const dir = getComputedStyle(el).direction === "rtl" ? -1 : 1;
        const distance = el.offsetWidth - el.offsetHeight;
        const start = el.getAttribute("aria-checked") === "true" ? distance : 0;
        const next = Math.min(distance, Math.max(0, start + dir * (e.clientX - drag.current.x)));
        el.style.setProperty("--drag", String(next * dir) + "px");
      }}
      onPointerUp={(e) => {
        props.onPointerUp?.(e);
        finish(e);
      }}
      onPointerCancel={(e) => {
        drag.current = null;
        e.currentTarget.style.removeProperty("--drag");
        props.onPointerCancel?.(e);
      }}
      onLostPointerCapture={(e) => {
        drag.current = null;
        e.currentTarget.style.removeProperty("--drag");
        props.onLostPointerCapture?.(e);
      }}
      onClickCapture={(e) => {
        if (cancelClick.current && e.detail !== 0) {
          e.preventDefault();
          e.stopPropagation();
        }
        cancelClick.current = false;
        props.onClickCapture?.(e);
      }}
      readOnly={pending || props.readOnly}
      style={withMotionStyle(motionStyle, props.style)}
    >
      {(state) => (
        <>
          {uncheckedValue !== undefined && formName && !state.checked && (
            <input
              type="hidden"
              name={formName}
              form={props.form}
              value={uncheckedValue}
              disabled={state.disabled}
            />
          )}
          {trackContent != null && (
            <span
              aria-hidden="true"
              data-slot="switch-track-content"
              className="pointer-events-none absolute inset-0 flex items-center justify-between px-2 text-xs/4 font-normal"
            >
              {trackContent}
            </span>
          )}
          <SwitchLeds
            led={lamps}
            small={led === undefined}
            checked={state.checked}
            offTone={offLedTone}
            device={device}
          />
          <SwitchThumbPrimitive
            data-slot="switch-thumb"
            className={cn(!machined && "tk-thumb", thumbClassName)}
            style={thumbStyle}
          >
            {device && (
              <SwitchWell appearance={appearance}>
                {typeof thumbContent === "function" ? thumbContent(state) : thumbContent}
              </SwitchWell>
            )}
            {!device && thumbContent != null && (
              <span aria-hidden="true" data-slot="switch-thumb-content">
                {typeof thumbContent === "function" ? thumbContent(state) : thumbContent}
              </span>
            )}
          </SwitchThumbPrimitive>
        </>
      )}
    </SwitchPrimitive>
  );
  if (!labels) return primitive;
  // A lever goes up and down, and its words too.
  const stacked = appearance === "lever";
  const inset = size === "lg" ? "px-3" : size === "sm" ? "px-1" : "px-2";
  const insetY = size === "lg" ? "py-3" : size === "sm" ? "py-1" : "py-2";
  return (
    <span
      data-slot="switch-with-labels"
      className={cn("inline-flex min-w-0 items-center gap-1", stacked ? "flex-row" : "flex-col")}
    >
      <span
        aria-hidden="true"
        data-slot="switch-labels"
        className={cn(
          "flex min-w-0 justify-between gap-2 text-2xs font-medium text-muted-foreground",
          stacked ? cn("flex-col-reverse self-stretch text-end", insetY) : cn("w-full", inset),
          labelsClassName,
        )}
      >
        <span>{labels.off}</span>
        <span>{labels.on}</span>
      </span>
      {primitive}
    </span>
  );
}
export { Switch, SwitchLabel, switchVariants };
