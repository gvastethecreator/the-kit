"use client";
import "./tooltip.css";
import * as React from "react";
import { flushSync } from "react-dom";
import type { Anchor } from "@ui-sdk/core";
import * as TooltipPrimitive from "@ui-sdk/react/tooltip";
import {
  floatingAnimatedPanelClass,
  floatingPopupClass,
  nativePopoverResetClass,
} from "@/components/ui/floating-styles";
import {
  customCollisionClass,
  PopupAnchorContext,
  useCustomCollisionPlacement,
  type CollisionAvoidance,
} from "@/components/ui/popup-placement";

import { anchoredEntryPose, useMergedRef, usePopupEntry } from "@/lib/animation/popup-entry";
import {
  PopupTriggerContext,
  usePopupContentTrigger,
  usePopupTriggerPart,
  usePopupTriggers,
  type PopupTriggerDetails,
  type PopupTriggerOptions,
} from "@/lib/popup-trigger";
import { usePortalContainer } from "@/lib/portal-container";
import { cn } from "@/lib/utils";
import { skinAttr, useContentSkin, type ContentSkin } from "@/lib/content-skin";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
const DEFAULT_TOOLTIP_DELAY = 400;
type TooltipGroup = {
  delay: number;
  closeDelay?: number;
  timeout: number;
  history: { opened: Set<symbol>; closedAt: number };
};
const TooltipDelayContext = React.createContext<TooltipGroup | null>(null);
function TooltipProvider({
  delay = DEFAULT_TOOLTIP_DELAY,
  closeDelay,
  timeout = 400,
  children,
}: {
  delay?: number;
  closeDelay?: number;
  timeout?: number;
  children?: React.ReactNode;
}) {
  const history = React.useRef({ opened: new Set<symbol>(), closedAt: -Infinity });
  const group = React.useMemo(
    () => ({ delay, closeDelay, timeout, history: history.current }),
    [delay, closeDelay, timeout],
  );
  return <TooltipDelayContext.Provider value={group}>{children}</TooltipDelayContext.Provider>;
}
type TrackCursorAxis = "none" | "x" | "y" | "both";
type TooltipSDKProps = React.ComponentProps<typeof TooltipPrimitive.Tooltip>;
type TooltipOpenChangeDetails = Parameters<NonNullable<TooltipSDKProps["onOpenChange"]>>[1];
type TooltipRootProps = Omit<TooltipSDKProps, "onOpenChange"> &
  PopupTriggerOptions & {
    onOpenChange?: (open: boolean, details: TooltipOpenChangeDetails & PopupTriggerDetails) => void;
    disableHoverablePopup?: boolean;
    trackCursorAxis?: TrackCursorAxis;
  };
type TriggerOptions = {
  delay?: number;
  closeDelay?: number;
  closeOnClick?: boolean;
  disabled?: boolean;
};
type TooltipContextValue = {
  activate: (trigger: HTMLElement, options: TriggerOptions) => void;
  enter: (event: React.PointerEvent<HTMLElement>, payload: unknown) => void;
  leave: (event?: React.PointerEvent<HTMLElement>) => void;
  contentEnter: () => void;
  cancel: (event: Event) => void;
  resume: () => void;
  pointer: React.RefObject<{ x: number; y: number } | null>;
  cursorAnchor: Anchor | undefined;
  disableHoverable: boolean;
  instant: React.RefObject<boolean>;
  content: React.RefObject<HTMLElement | null>;
};
const TooltipContext = React.createContext<TooltipContextValue | null>(null);
function Tooltip({
  container,
  delay,
  closeDelay,
  controller,
  disabled,
  open,
  defaultOpen,
  onOpenChange,
  disableHoverablePopup = false,
  trackCursorAxis = "none",
  closeOnPress,
  actionsRef,
  triggerId,
  defaultTriggerId,
  ...props
}: TooltipRootProps) {
  const group = React.useContext(TooltipDelayContext);
  const scopedContainer = usePortalContainer();
  const anchor = React.useRef<Anchor | null>(null);
  const pointer = React.useRef<{ x: number; y: number } | null>(null);
  const content = React.useRef<HTMLElement | null>(null);
  const instant = React.useRef(false);
  const [owner] = React.useState(() => Symbol());
  const localController = React.useMemo(() => TooltipPrimitive.createTooltipController(), []);
  const api = controller ?? localController;
  const triggers = usePopupTriggers<TooltipOpenChangeDetails, typeof api>(() => api, {
    controller: api,
    open,
    defaultOpen,
    actionsRef,
    triggerId,
    defaultTriggerId,
    onOpenChange,
  });
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hoverDue = React.useRef<number | null>(null);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const manualHover = React.useRef(false);
  const canceledIntent = React.useRef(false);
  const cancel = React.useCallback(
    (event: Event) => {
      canceledIntent.current = true;
      clearTimeout(timer.current);
      hoverDue.current = null;
      if (api.isOpen())
        api.close(event instanceof KeyboardEvent ? { reason: "escape-key", event } : undefined);
    },
    [api],
  );
  const resume = React.useCallback(() => {
    canceledIntent.current = false;
  }, []);
  React.useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.isComposing) {
        if (api.isOpen()) flushSync(() => cancel(event));
        else cancel(event);
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [api, cancel]);
  const [triggerOptions, setTriggerOptions] = React.useState<TriggerOptions>({});
  const activeOptions = React.useRef<TriggerOptions>({});
  const activate = React.useCallback((trigger: HTMLElement, options: TriggerOptions) => {
    anchor.current = trigger;
    activeOptions.current = options;
    setTriggerOptions((previous) =>
      previous.delay === options.delay &&
      previous.closeDelay === options.closeDelay &&
      previous.closeOnClick === options.closeOnClick &&
      previous.disabled === options.disabled
        ? previous
        : options,
    );
  }, []);
  const effectiveDelay = delay ?? group?.delay;
  const history = group?.history;
  const customTimeout = group != null && group.timeout !== 400;
  const setInstant = React.useCallback((value: boolean) => {
    instant.current = value;
    content.current?.toggleAttribute("data-group-instant", value);
  }, []);
  const markOpen = React.useCallback(
    (next: boolean) => {
      if (!history) return;
      if (next) history.opened.add(owner);
      else if (history.opened.delete(owner)) history.closedAt = performance.now();
    },
    [history, owner],
  );
  React.useEffect(() => {
    if (open ?? defaultOpen) markOpen(true);
    if (open === false) markOpen(false);
  }, [open, defaultOpen, markOpen]);
  React.useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(closeTimer.current);
      markOpen(false);
    },
    [markOpen],
  );
  const contentEnter = React.useCallback(() => clearTimeout(closeTimer.current), []);
  const leave = React.useCallback(
    (event?: React.PointerEvent<HTMLElement>) => {
      clearTimeout(timer.current);
      hoverDue.current = null;
      if (!event || !manualHover.current) return;
      const target = event.relatedTarget;
      const trigger = anchor.current;
      if (
        target instanceof Node &&
        ((trigger instanceof HTMLElement && trigger.contains(target)) ||
          (!disableHoverablePopup && content.current?.contains(target)))
      )
        return;
      clearTimeout(closeTimer.current);
      const nativeEvent = event.nativeEvent;
      const grace = disableHoverablePopup ? 0 : 80;
      closeTimer.current = setTimeout(
        () => {
          if (manualHover.current) api.close({ reason: "trigger-hover", event: nativeEvent });
        },
        Math.max(activeOptions.current.closeDelay ?? closeDelay ?? group?.closeDelay ?? 0, grace),
      );
    },
    [api, closeDelay, group?.closeDelay, disableHoverablePopup],
  );
  const enter = React.useCallback(
    (event: React.PointerEvent<HTMLElement>, payload: unknown) => {
      resume();
      anchor.current = event.currentTarget;
      pointer.current = { x: event.clientX, y: event.clientY };
      if (
        (!customTimeout && activeOptions.current.delay === undefined) ||
        disabled ||
        activeOptions.current.disabled ||
        event.pointerType === "touch"
      )
        return;
      leave();
      contentEnter();
      const warm =
        group != null &&
        (group.history.opened.size > 0 ||
          performance.now() - group.history.closedAt < group.timeout);
      const wait = warm
        ? 0
        : Math.max(0, activeOptions.current.delay ?? effectiveDelay ?? DEFAULT_TOOLTIP_DELAY);
      hoverDue.current = performance.now() + wait;
      const trigger = event.currentTarget;
      const nativeEvent = event.nativeEvent;
      timer.current = setTimeout(
        () => {
          if (hoverDue.current == null || api.isOpen() || !trigger.isConnected) return;
          setInstant(warm);
          manualHover.current = true;
          hoverDue.current = performance.now();
          void api.open({ reason: "trigger-hover", event: nativeEvent, anchor: trigger, payload });
        },
        warm ? 0 : wait + 20,
      );
    },
    [customTimeout, disabled, leave, contentEnter, group, effectiveDelay, api, setInstant, resume],
  );
  const cursorAnchor = React.useMemo<Anchor | undefined>(() => {
    if (trackCursorAxis === "none") return undefined;
    return {
      getBoundingClientRect: () => {
        const trigger = anchor.current;
        const rect =
          trigger && "getBoundingClientRect" in trigger
            ? trigger.getBoundingClientRect()
            : new DOMRect();
        const at = pointer.current;
        const x = at && (trackCursorAxis === "x" || trackCursorAxis === "both");
        const y = at && (trackCursorAxis === "y" || trackCursorAxis === "both");
        return {
          x: x ? at.x : rect.x,
          y: y ? at.y : rect.y,
          width: x ? 0 : rect.width,
          height: y ? 0 : rect.height,
        };
      },
    };
  }, [trackCursorAxis]);
  const context = React.useMemo(
    () => ({
      activate,
      enter,
      leave,
      contentEnter,
      cancel,
      resume,
      pointer,
      cursorAnchor,
      disableHoverable: disableHoverablePopup,
      instant,
      content,
    }),
    [activate, enter, leave, contentEnter, cancel, resume, cursorAnchor, disableHoverablePopup],
  );
  return (
    <PopupAnchorContext.Provider value={anchor}>
      <TooltipContext.Provider value={context}>
        <PopupTriggerContext.Provider value={triggers.value}>
          <TooltipPrimitive.Tooltip
            container={container ?? scopedContainer}
            delay={triggerOptions.delay ?? effectiveDelay}
            closeDelay={triggerOptions.closeDelay ?? closeDelay ?? group?.closeDelay}
            closeOnPress={triggerOptions.closeOnClick ?? closeOnPress}
            disabled={disabled}
            open={open}
            defaultOpen={defaultOpen}
            controller={api}
            onOpenChange={(next, details) => {
              if (
                next &&
                (details.reason === "trigger-hover" || details.reason === "trigger-focus") &&
                canceledIntent.current
              ) {
                details.cancel();
                return;
              }
              if (next && details.reason.startsWith("trigger-") && activeOptions.current.disabled) {
                details.cancel();
                return;
              }
              if (
                !next &&
                details.reason === "trigger-press" &&
                activeOptions.current.closeOnClick === false
              ) {
                details.cancel();
                return;
              }
              if (
                (customTimeout || activeOptions.current.delay !== undefined) &&
                next &&
                details.reason === "trigger-hover" &&
                (hoverDue.current == null || performance.now() < hoverDue.current - 1)
              ) {
                details.cancel();
                return;
              }
              if (next && details.reason !== "trigger-hover") setInstant(false);
              if (next) clearTimeout(timer.current);
              else {
                setInstant(false);
                manualHover.current = false;
                clearTimeout(closeTimer.current);
              }
              if (triggers.change(next, details) && open === undefined) markOpen(next);
            }}
            {...props}
          />
        </PopupTriggerContext.Provider>
      </TooltipContext.Provider>
    </PopupAnchorContext.Provider>
  );
}
function TooltipTrigger({
  ref,
  onPointerEnter,
  onPointerLeave,
  onPointerMove,
  onPointerOverCapture,
  onPointerDownCapture,
  onFocusCapture,
  onContextMenuCapture,
  onFocus,
  delay,
  closeDelay,
  closeOnClick,
  disabled,
  render,
  ...props
}: Omit<React.ComponentProps<typeof TooltipPrimitive.TooltipTrigger>, "disabled"> &
  TriggerOptions) {
  const anchor = React.useContext(PopupAnchorContext);
  const tooltip = React.useContext(TooltipContext);
  const trigger = usePopupTriggerPart(props);
  const options = { delay, closeDelay, closeOnClick, disabled };
  const setAnchor = React.useCallback(
    (node: HTMLElement | null) => {
      if (anchor) anchor.current = node;
      return () => {
        if (anchor?.current === node) anchor.current = null;
      };
    },
    [anchor],
  );
  return (
    <TooltipPrimitive.TooltipTrigger
      ref={useMergedRef(setAnchor, ref)}
      onPointerOverCapture={(event) => {
        tooltip?.activate(event.currentTarget, options);
        onPointerOverCapture?.(event);
      }}
      onPointerDownCapture={(event) => {
        tooltip?.activate(event.currentTarget, options);
        if (event.button === 2) tooltip?.cancel(event.nativeEvent);
        onPointerDownCapture?.(event);
      }}
      onContextMenuCapture={(event) => {
        tooltip?.cancel(event.nativeEvent);
        onContextMenuCapture?.(event);
      }}
      onFocusCapture={(event) => {
        tooltip?.resume();
        tooltip?.activate(event.currentTarget, options);
        onFocusCapture?.(event);
      }}
      onPointerEnter={(event) => {
        tooltip?.activate(event.currentTarget, options);
        tooltip?.enter(event, props.payload);
        if (event.pointerType !== "touch" && !disabled) trigger.reach(event, "trigger-hover");
        onPointerEnter?.(event);
      }}
      onPointerLeave={(event) => {
        tooltip?.leave(event);
        onPointerLeave?.(event);
      }}
      onPointerMove={(event) => {
        if (tooltip) tooltip.pointer.current = { x: event.clientX, y: event.clientY };
        onPointerMove?.(event);
      }}
      onFocus={(event) => {
        if (anchor) anchor.current = event.currentTarget;
        if (tooltip) tooltip.pointer.current = null;
        if (!disabled && event.currentTarget.matches(":focus-visible"))
          trigger.reach(event, "trigger-focus");
        onFocus?.(event);
      }}
      render={trigger.render(render) as typeof render}
      {...props}
    />
  );
}
type TooltipContentProps = Omit<
  React.ComponentProps<typeof TooltipPrimitive.TooltipContent>,
  "children" | "title"
> & {
  children?: React.ReactNode;
  collisionAvoidance?: CollisionAvoidance;
  shortcut?: React.ReactNode;
  variant?: "label" | "rich";
  title?: React.ReactNode;
  description?: React.ReactNode;
  preview?: React.ReactNode;
  previewClassName?: string;

  motion?: MotionPreference;
  skin?: ContentSkin;
};
function TooltipContent({
  className,
  side = "top",
  align = "center",
  sideOffset = 8,
  collisionAvoidance,
  shortcut,
  variant = "label",
  title,
  description,
  preview,
  previewClassName,

  motion,
  skin: skinProp,
  onPointerEnter,
  onPointerLeave,
  children,
  ref,
  ...props
}: TooltipContentProps) {
  const skin = useContentSkin(skinProp);
  const entry = usePopupEntry({
    from: anchoredEntryPose,

    motion,
  });
  const tooltip = React.useContext(TooltipContext);
  const trigger = usePopupContentTrigger();
  const anchor = props.anchor ?? tooltip?.cursorAnchor ?? trigger.anchor;
  const placementRef = useCustomCollisionPlacement({
    side,
    align,
    sideOffset,
    alignOffset: props.alignOffset,
    collisionPadding: props.collisionPadding,
    anchor,
    collisionAvoidance,
  });
  const groupContent = tooltip?.content;
  const groupInstant = tooltip?.instant;
  const ownRef = React.useCallback(
    (node: HTMLElement | null) => {
      if (groupContent) groupContent.current = node;
      node?.toggleAttribute("data-group-instant", groupInstant?.current ?? false);
      const stopPlacement = placementRef(node);
      const stopEntry = entry.ref(node);
      return () => {
        stopEntry?.();
        stopPlacement?.();
        if (groupContent?.current === node) groupContent.current = null;
      };
    },
    [placementRef, entry.ref, groupContent, groupInstant],
  );
  const setRef = useMergedRef(ownRef, ref);
  return (
    <TooltipPrimitive.TooltipContent
      side={side}
      align={align}
      sideOffset={sideOffset}
      ref={setRef}
      data-animation-engine={entry.engine}
      data-entry={entry.mode}
      data-variant={variant}
      data-skin={skinAttr(skin)}
      className={cn(
        nativePopoverResetClass,
        floatingPopupClass,
        "flex w-fit max-w-64 transform-gpu items-center gap-2 px-2 py-1 text-xs text-balance [contain:paint] backface-hidden",
        variant === "rich" &&
          "w-60 max-w-[calc(100vw-2rem)] flex-col items-stretch gap-2 p-3 text-start",
        floatingAnimatedPanelClass,
        collisionAvoidance && customCollisionClass,
        tooltip?.disableHoverable && "pointer-events-none",
        "data-group-instant:transition-none data-instant:transition-none data-group-instant:data-starting-style:translate-none data-group-instant:data-starting-style:scale-100 data-group-instant:data-starting-style:opacity-100 data-instant:data-starting-style:translate-none data-instant:data-starting-style:scale-100 data-instant:data-starting-style:opacity-100",
        className,
      )}
      {...props}
      onPointerEnter={(event) => {
        tooltip?.contentEnter();
        onPointerEnter?.(event);
      }}
      onPointerLeave={(event) => {
        tooltip?.leave(event);
        onPointerLeave?.(event);
      }}
      anchor={anchor}
      style={withMotionStyle(entry.motionStyle, props.style)}
    >
      {variant === "rich" ? (
        <>
          <div
            data-slot="tooltip-heading"
            className="flex items-baseline justify-between gap-2 type-heading"
          >
            <span className="min-w-0">{title ?? children}</span>
            {shortcut ? (
              <span
                data-slot="tooltip-shortcut"
                className="shrink-0 font-mono text-2xs font-normal tracking-normal text-muted-foreground tabular-nums"
              >
                {shortcut}
              </span>
            ) : null}
          </div>
          {description != null && (
            <div data-slot="tooltip-description" className="text-pretty text-muted-foreground">
              {description}
            </div>
          )}
          {preview != null && (
            <div
              data-slot="tooltip-preview"
              className={cn("overflow-hidden rounded-control-sm bg-well", previewClassName)}
            >
              {preview}
            </div>
          )}
        </>
      ) : (
        (children ?? title)
      )}
      {shortcut && variant !== "rich" ? (
        <span
          data-slot="tooltip-shortcut"
          className="font-mono text-2xs text-muted-foreground tabular-nums"
        >
          {shortcut}
        </span>
      ) : null}
    </TooltipPrimitive.TooltipContent>
  );
}
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
