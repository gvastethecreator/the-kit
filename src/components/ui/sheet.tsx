"use client";
import "./sheet.css";
import * as React from "react";
import * as SheetPrimitive from "@ui-sdk/react/dialog";
import { bindDrag, dispatch, type ChangeDetails } from "@ui-sdk/core";
import { createVelocityTracker, projectDistance } from "@ui-sdk/react/gesture";
import type { SnapPoint } from "@ui-sdk/core/drawer";
import { AppIcon } from "@/lib/icons";
import { overlayCloseClass } from "@/components/ui/floating-styles";

import { useMergedRef, usePopupEntry, type PopupEntryPose } from "@/lib/animation/popup-entry";
import {
  nonNativeButton,
  PopupTriggerContext,
  usePopupContentTrigger,
  usePopupTriggerPart,
  usePopupTriggers,
  type NativeButtonOption,
  type PopupTriggerDetails,
  type PopupTriggerOptions,
} from "@/lib/popup-trigger";
import { usePortalContainer } from "@/lib/portal-container";
import { cn } from "@/lib/utils";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { markScrolled, modalScrimClass, useModalScrim } from "@/lib/modal-panel";
export type SheetSide = "top" | "right" | "bottom" | "left";
type SnapReason = "swipe" | "handle-press" | "handle-key" | "imperative";
type SheetRootProps = React.ComponentProps<typeof SheetPrimitive.Dialog>;
type SheetOpenChangeDetails = Parameters<NonNullable<SheetRootProps["onOpenChange"]>>[1];
type SheetProps = Omit<SheetRootProps, "presentation" | "onOpenChange"> &
  PopupTriggerOptions & {
    onOpenChange?: (open: boolean, details: SheetOpenChangeDetails & PopupTriggerDetails) => void;
    side?: SheetSide;
    snapPoints?: SnapPoint[];
    snapPoint?: SnapPoint | null;
    defaultSnapPoint?: SnapPoint | null;
    onSnapPointChange?: (point: SnapPoint, details: ChangeDetails<SnapReason>) => void;
    snapToSequentialPoints?: boolean;
  };
function useSheetState({
  open,
  modal = true,
  side = "right",
  snapPoints,
  snapPoint,
  defaultSnapPoint = snapPoints?.[0],
  onSnapPointChange,
  snapToSequentialPoints = false,
  controller,
  dismissible = true,
  onDismissAttempt,
}: SheetProps) {
  const [ownController] = React.useState(() => SheetPrimitive.createDialogController());
  const [ownSnap, setOwnSnap] = React.useState(defaultSnapPoint);
  const [opened, setOpened] = React.useState({ open, defaultSnapPoint });
  if (opened.open !== open || opened.defaultSnapPoint !== defaultSnapPoint) {
    setOpened({ open, defaultSnapPoint });
    if (open) setOwnSnap(defaultSnapPoint);
  }
  const active = snapPoint === undefined ? ownSnap : snapPoint;
  return {
    side,
    modal,
    points: side === "bottom" ? snapPoints : undefined,
    active,
    resetSnap: () => setOwnSnap(defaultSnapPoint),
    sequential: snapToSequentialPoints,
    controller: controller ?? ownController,
    dismissible,
    onDismissAttempt,
    changeSnap(point: SnapPoint, reason: SnapReason, event: Event) {
      if (point === active) return;
      const canceled = dispatch(
        { options: () => ({ onSnapPointChange }) },
        "onSnapPointChange",
        point,
        { reason, event },
      );
      if (snapPoint === undefined && !canceled) setOwnSnap(point);
    },
  };
}
const SheetContext = React.createContext<ReturnType<typeof useSheetState> | null>(null);
function Sheet({
  side,
  snapPoints,
  snapPoint,
  defaultSnapPoint,
  onSnapPointChange,
  snapToSequentialPoints,
  controller,
  dismissible,
  onDismissAttempt,
  onOpenChange,
  container,
  actionsRef,
  triggerId,
  defaultTriggerId,
  ...props
}: SheetProps) {
  const sheet = useSheetState({
    open: props.open,
    modal: props.modal,
    side,
    snapPoints,
    snapPoint,
    defaultSnapPoint,
    onSnapPointChange,
    snapToSequentialPoints,
    controller,
    dismissible,
    onDismissAttempt,
  });
  const scopedContainer = usePortalContainer();
  const triggers = usePopupTriggers<SheetOpenChangeDetails, typeof sheet.controller>(
    () => sheet.controller,
    {
      controller: sheet.controller,
      open: props.open,
      defaultOpen: props.defaultOpen,
      actionsRef,
      triggerId,
      defaultTriggerId,
      onOpenChange,
    },
  );
  return (
    <SheetContext.Provider value={sheet}>
      <PopupTriggerContext.Provider value={triggers.value}>
        <SheetPrimitive.Dialog
          {...props}
          controller={sheet.controller}
          container={container ?? scopedContainer}
          dismissible={dismissible}
          onDismissAttempt={onDismissAttempt}
          onOpenChange={(open, details) => {
            if (triggers.change(open, details) && open) sheet.resetSnap();
          }}
        />
      </PopupTriggerContext.Provider>
    </SheetContext.Provider>
  );
}
function SheetTrigger({
  nativeButton = true,
  render,
  onClick,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.DialogTrigger> & NativeButtonOption) {
  const trigger = usePopupTriggerPart(props);
  const part = {
    ...props,
    render: trigger.render(render) as typeof render,
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      trigger.press(event);
    },
  };
  return (
    <SheetPrimitive.DialogTrigger
      data-name="sheet-trigger"
      {...(nativeButton ? part : nonNativeButton(part))}
    />
  );
}
function SheetClose({
  nativeButton = true,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.DialogClose> & NativeButtonOption) {
  return (
    <SheetPrimitive.DialogClose
      data-name="sheet-close"
      {...(nativeButton ? props : nonNativeButton(props, true))}
    />
  );
}
const popupBySide: Record<SheetSide, string> = {
  right:
    "inset-y-0 right-0 left-auto h-full w-[min(92vw,26rem)] rounded-l-surface [translate:var(--sheet-drag,0px)_0] data-[entry=css]:data-starting-style:[transform:translateX(calc(100%+8px))] data-ending-style:[transform:translateX(calc(100%+8px))]!",
  left: "inset-y-0 left-0 right-auto h-full w-[min(92vw,26rem)] rounded-r-surface [translate:var(--sheet-drag,0px)_0] data-[entry=css]:data-starting-style:[transform:translateX(calc(-100%-8px))] data-ending-style:[transform:translateX(calc(-100%-8px))]!",
  bottom:
    "inset-x-0 bottom-0 top-auto -mb-(--sheet-offset) max-h-[85svh] w-full rounded-t-surface [translate:0_var(--sheet-drag,0px)] data-[entry=css]:data-starting-style:[transform:translateY(calc(100%+8px))] data-ending-style:[transform:translateY(calc(100%+8px))]!",
  top: "inset-x-0 top-0 bottom-auto max-h-[85svh] w-full rounded-b-surface [translate:0_var(--sheet-drag,0px)] data-[entry=css]:data-starting-style:[transform:translateY(calc(-100%-8px))] data-ending-style:[transform:translateY(calc(-100%-8px))]!",
};
function extent(point: SnapPoint, viewport: number, size: number, font: number) {
  const value =
    typeof point === "number"
      ? point <= 1
        ? point * viewport
        : point
      : point === "content"
        ? size
        : point.endsWith("%")
          ? (parseFloat(point) / 100) * viewport
          : point.endsWith("rem")
            ? parseFloat(point) * font
            : parseFloat(point);
  return Math.max(0, Math.min(size, value));
}
function useSheetGesture(
  sheet: NonNullable<React.ContextType<typeof SheetContext>>,
  travel: React.RefObject<((from?: PopupEntryPose) => void) | undefined>,
) {
  const [element, setElement] = React.useState<HTMLDivElement | null>(null);
  const [size, setSize] = React.useState({ panel: 0, viewport: 0, font: 16 });
  const vertical = sheet.side === "top" || sheet.side === "bottom";
  const sign = sheet.side === "left" || sheet.side === "top" ? -1 : 1;
  React.useLayoutEffect(() => {
    if (!element) return;
    const measure = () => {
      const panel = vertical ? element.offsetHeight : element.offsetWidth;
      if (panel)
        setSize({
          panel,
          viewport: vertical ? window.innerHeight : window.innerWidth,
          font: parseFloat(getComputedStyle(document.documentElement).fontSize),
        });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [element, vertical]);
  const points = (sheet.points ?? [])
    .map((value) => ({
      value,
      extent: extent(value, size.viewport, size.panel, size.font),
    }))
    .sort((a, b) => a.extent - b.extent);
  const active = points.find((point) => point.value === sheet.active) ?? points[0];
  const rest = active?.extent ?? size.panel;
  const offset = size.panel - rest;
  const shift = (node: HTMLElement) => {
    const { transform } = getComputedStyle(node);
    if (!transform || transform === "none") return 0;
    const matrix = new DOMMatrixReadOnly(transform);
    return vertical ? matrix.m42 : matrix.m41;
  };
  const detent = React.useRef({ value: active?.value, offset, open: false });
  React.useLayoutEffect(() => {
    const before = detent.current;
    const open = element?.hasAttribute("data-open") ?? false;
    detent.current = { value: active?.value, offset, open };
    if (
      element &&
      open &&
      before.open &&
      before.value !== active?.value &&
      before.offset !== offset
    )
      travel.current?.({ y: before.offset - offset + shift(element) });
  });
  const cleanup = React.useRef<(() => void) | undefined>(undefined);
  React.useEffect(() => () => cleanup.current?.(), [element, sheet.side]);
  React.useEffect(() => {
    if (!element) return;
    const clear = () => {
      if (element.hasAttribute("data-closed")) {
        cleanup.current?.();
        element.removeAttribute("data-swiping");
        element.style.removeProperty("--sheet-drag");
      }
    };
    const observer = new MutationObserver(clear);
    observer.observe(element, { attributes: true, attributeFilter: ["data-closed"] });
    return () => observer.disconnect();
  }, [element]);
  const pointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const panel = event.currentTarget;
    const target = event.target as HTMLElement;
    const layer = target.closest("[popover]");
    if (
      event.defaultPrevented ||
      !event.isPrimary ||
      event.button !== 0 ||
      !panel.contains(target) ||
      (layer !== panel && panel.contains(layer)) ||
      target.closest(
        "input, textarea, select, a, [contenteditable], button:not([data-slot=sheet-handle]), :is([role=slider], [role=combobox], [role=listbox], [role=option], [role=switch], [role=checkbox], [role=radio], [role=tab], [role=spinbutton])",
      )
    )
      return;
    if (
      vertical &&
      event.pointerType !== "mouse" &&
      target.closest('[data-slot="sheet-body"]') &&
      !target.closest('[data-slot="sheet-header"]')
    )
      return;
    cleanup.current?.();
    const coordinate = (e: PointerEvent) => sign * (vertical ? e.clientY : e.clientX);
    const start = coordinate(event.nativeEvent);
    const velocity = createVelocityTracker();
    velocity.add(event.timeStamp, start);
    let movement = 0;
    let carried = 0;
    const reset = () => {
      panel.removeAttribute("data-swiping");
      panel.style.removeProperty("--sheet-drag");
      if (movement) travel.current?.({ [vertical ? "y" : "x"]: sign * movement });
    };
    cleanup.current = bindDrag(panel, event.nativeEvent, {
      threshold: event.pointerType === "mouse" ? 4 : 8,
      cancelOnEscape: true,
      onStart: (move) => {
        const along = Math.abs(coordinate(move) - start);
        const cross = vertical
          ? Math.abs(move.clientX - event.clientX)
          : Math.abs(move.clientY - event.clientY);
        if (cross > along) return false;
        carried = sign * shift(panel);
        panel.setAttribute("data-swiping", "");
        travel.current?.();
        return true;
      },
      onMove: ({ event: move }) => {
        const position = coordinate(move);
        velocity.add(move.timeStamp, position);
        movement = Math.min(rest, Math.max(-offset, carried + position - start));
        panel.style.setProperty("--sheet-drag", `${sign * movement}px`);
      },
      onEnd: (up, canceled) => {
        if (!panel.hasAttribute("data-swiping")) return;
        if (!canceled) {
          const speed = velocity.velocity(up.timeStamp);
          const projected =
            rest - movement - (Math.abs(speed) >= 0.5 ? projectDistance(speed, 0.99) : 0);
          const candidates = [
            { extent: 0, value: null },
            ...(points.length ? points : [{ extent: rest, value: null }]),
          ];
          const index = active ? candidates.findIndex((point) => point.value === active.value) : 1;
          const eligible = sheet.sequential
            ? candidates.slice(Math.max(0, index - 1), index + 2)
            : candidates;
          const next = eligible.reduce((best, point) =>
            Math.abs(point.extent - projected) < Math.abs(best.extent - projected) ? point : best,
          );
          if (next.extent === 0) {
            if (!sheet.dismissible) sheet.onDismissAttempt?.({ reason: "swipe", event: up });
            else if (sheet.controller.close({ reason: "swipe", event: up })) {
              panel.removeAttribute("data-swiping");
              requestAnimationFrame(() => {
                if (!panel.hasAttribute("data-closed")) reset();
              });
              return;
            }
          } else if (next.value !== null) sheet.changeSnap(next.value, "swipe", up);
        }
        reset();
      },
    });
  };
  function step(key: string, event: Event) {
    if (!points.length) return;
    const index = active ? points.indexOf(active) : 0;
    const next =
      key === "Home"
        ? 0
        : key === "End"
          ? points.length - 1
          : key === "ArrowDown"
            ? index - 1
            : key === "ArrowUp"
              ? index + 1
              : (index + 1) % points.length;
    const point = points[Math.max(0, Math.min(points.length - 1, next))];
    if (point)
      sheet.changeSnap(point.value, key === "click" ? "handle-press" : "handle-key", event);
  }
  const position = active && `Size ${points.indexOf(active) + 1} of ${points.length}`;
  return { setElement, pointerDown, offset, step, position };
}
type SheetContentProps = Omit<
  React.ComponentProps<typeof SheetPrimitive.DialogContent<unknown>>,
  "inline"
> & {
  showCloseButton?: boolean;
  showHandle?: boolean;
  backdrop?: boolean;
  keepMounted?: boolean;
  placement?: "viewport" | "container";

  motion?: MotionPreference;
};
const HANDLE_CLASS =
  "h-1 w-10 rounded-full bg-well shadow-(--well-shadow) forced-colors:bg-[CanvasText]";
function SheetContent({
  className,
  children,
  showCloseButton = true,
  showHandle = true,
  backdrop = true,
  keepMounted = false,
  placement = "viewport",
  container,

  motion,
  ref,
  ...props
}: SheetContentProps) {
  const sheet = React.useContext(SheetContext);
  if (!sheet) throw new Error("SheetContent must be used within a Sheet.");
  const trigger = usePopupContentTrigger();
  const { side } = sheet;
  const entry = usePopupEntry({
    from: (element) => {
      const distance =
        (side === "top" || side === "bottom" ? element.offsetHeight : element.offsetWidth) + 8;
      return side === "left"
        ? { x: -distance }
        : side === "right"
          ? { x: distance }
          : side === "top"
            ? { y: -distance }
            : { y: distance };
    },

    motion,
  });
  const gesture = useSheetGesture(sheet, entry.travel);
  const refWithEntry = useMergedRef(entry.ref, ref);
  const setRef = useMergedRef<HTMLDivElement>(refWithEntry, gesture.setElement);
  const vertical = side === "top" || side === "bottom";
  const inline = placement === "container";
  const scrim = useModalScrim(sheet.modal === true && placement === "viewport");
  const panelClass = cn(
    "pointer-events-auto m-0 flex flex-col overflow-hidden border border-(--floating-border) surface-modal p-(--surface-space) text-popover-foreground outline-none select-text",
    "duration-(--motion-spring-duration) ease-(--motion-spring) data-ending-style:transition-[transform,translate]! data-ending-style:duration-(--motion-duration-fast) data-ending-style:ease-(--motion-ease-out) data-swiping:transition-none! data-swiping:select-none data-[entry=css]:transition-[transform,translate]",
    "data-[entry=instant]:transition-none! data-[entry=instant]:data-ending-style:[transform:none]! motion-reduce:transition-none!",
    !vertical && "touch-pan-y",
    sheet.points?.length && "h-[85svh]",
    inline ? "absolute" : "fixed",
    popupBySide[side],
    inline && !vertical && "max-w-full",
  );
  const { onPointerDown, style, ...rest } = props;
  return (
    <>
      {backdrop ? (
        <SheetPrimitive.DialogBackdrop
          data-name="sheet-overlay"
          ref={scrim}
          data-entry={entry.mode}
          className={cn(modalScrimClass, inline ? "pointer-events-none absolute" : "fixed")}
          style={entry.motionStyle}
        />
      ) : null}
      <SheetPrimitive.DialogContent
        {...rest}
        finalFocus={rest.finalFocus ?? trigger.finalFocus}
        ref={setRef}
        keepMounted={keepMounted}
        container={container}
        inline={inline}
        data-name="sheet-content"
        data-side={side}
        data-animation-engine={entry.engine}
        data-entry={entry.mode}
        data-snap-point={sheet.points?.length ? (sheet.active ?? sheet.points[0]) : undefined}
        className={
          typeof className === "function"
            ? (state) => cn(panelClass, className(state))
            : cn(panelClass, className)
        }
        onPointerDown={(event) => {
          onPointerDown?.(event);
          gesture.pointerDown(event);
        }}
        style={withMotionStyle(
          entry.motionStyle,
          (state: SheetPrimitive.DialogContentState<unknown>) =>
            ({
              ...(typeof style === "function" ? style(state) : style),
              "--sheet-offset": `${gesture.offset}px`,
            }) as React.CSSProperties,
        )}
      >
        {(state) => (
          <div
            className="flex min-h-0 flex-1 flex-col"
            style={{ maxHeight: "calc(100% - var(--sheet-offset, 0px))" }}
          >
            {showHandle && vertical ? (
              sheet.points?.length ? (
                <button
                  type="button"
                  aria-label="Resize sheet"
                  aria-description={gesture.position}
                  data-slot="sheet-handle"
                  onClick={(event) => gesture.step("click", event.nativeEvent)}
                  onKeyDown={(event) => {
                    if (["Home", "End", "ArrowUp", "ArrowDown"].includes(event.key)) {
                      event.preventDefault();
                      gesture.step(event.key, event.nativeEvent);
                    }
                  }}
                  className="mx-auto -mt-3 mb-1 flex h-6 w-12 shrink-0 touch-none items-center justify-center rounded-full focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-offset-(--focus-ring-offset) focus-visible:outline-focus-ring focus-visible:outline-solid"
                >
                  <span className={HANDLE_CLASS} />
                </button>
              ) : (
                <div
                  aria-hidden="true"
                  data-slot="sheet-handle"
                  className={cn(
                    HANDLE_CLASS,
                    "mx-auto shrink-0 touch-none",
                    side === "bottom" ? "-mt-3 mb-3" : "order-last mt-3 -mb-3",
                  )}
                />
              )
            ) : null}
            <div
              data-slot="sheet-body"
              onScroll={markScrolled}
              className="peer -m-3 flex min-h-0 flex-1 touch-pan-y flex-col gap-4 overflow-y-auto overscroll-contain p-3"
            >
              {typeof children === "function" ? children(state) : children}
            </div>
            {showCloseButton ? (
              <SheetClose
                className={cn(
                  overlayCloseClass,
                  "end-[max(0px,calc(var(--surface-space)-1rem))] top-[max(0px,calc(var(--surface-space)-1rem))] size-11 touch-manipulation peer-data-scrolled:backdrop-blur-md focus-visible:-outline-offset-(--focus-ring-width)",
                )}
              >
                <AppIcon name="x" />
                <span className="sr-only">Close</span>
              </SheetClose>
            ) : null}
          </div>
        )}
      </SheetPrimitive.DialogContent>
    </>
  );
}
function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex touch-none flex-col gap-2 pe-8", className)}
      {...props}
    />
  );
}
function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn(
        "mt-auto flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    />
  );
}
function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.DialogTitle>) {
  return (
    <SheetPrimitive.DialogTitle
      data-name="sheet-title"
      className={
        typeof className === "function"
          ? (state) => cn("type-trim type-heading text-lg text-balance", className(state))
          : cn("type-trim type-heading text-lg text-balance", className)
      }
      {...props}
    />
  );
}
function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.DialogDescription>) {
  return (
    <SheetPrimitive.DialogDescription
      data-name="sheet-description"
      className={
        typeof className === "function"
          ? (state) => cn("type-trim text-sm text-pretty text-muted-foreground", className(state))
          : cn("type-trim text-sm text-pretty text-muted-foreground", className)
      }
      {...props}
    />
  );
}
export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
};
