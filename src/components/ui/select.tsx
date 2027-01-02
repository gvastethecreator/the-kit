"use client";
import "./select.css";
import * as React from "react";
import * as SelectPrimitive from "@ui-sdk/react/select";
import { cva, type VariantProps } from "class-variance-authority";
import { AppIcon } from "@/lib/icons";
import { fieldSurfaceVariants, useFieldInteraction } from "@/lib/field-control";
import {
  floatingAnimatedPanelClass,
  floatingHoverClass,
  floatingPressClass,
  floatingLabelClass,
  floatingPopupClass,
  floatingSeparatorClass,
  nativePopoverResetClass,
  type FloatingSeparatorOption,
} from "@/components/ui/floating-styles";

import {
  anchoredEntryPose,
  popupEntryFrom,
  useMergedRef,
  usePopupEntry,
} from "@/lib/animation/popup-entry";
import {
  StaticPopupAnchor,
  StaticPopupFrame,
  staticClass,
  useInStaticPopup,
  useStaticTrigger,
  useStaticFrame,
} from "@/components/ui/static-popup";
import { useComposedRefs } from "@/lib/compose-refs";
import {
  nonNativeButton,
  usePopupActions,
  type NativeButtonOption,
  type PopupActions,
} from "@/lib/popup-trigger";
import { usePortalContainer } from "@/lib/portal-container";
import { cn } from "@/lib/utils";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { useMotion } from "@/lib/animation/runtime";
const selectTriggerFinishLayerClass =
  "isolate after:pointer-events-none after:absolute after:inset-0 after:z-(--layer-below) after:rounded-[inherit] after:bg-(image:--surface-button-gradient) after:shadow-(--surface-button-shadow) hover:after:shadow-(--surface-button-shadow-hover) active:after:shadow-(--surface-button-shadow-press)";
const selectTriggerVariants = cva(
  [
    "group/select-trigger relative flex min-w-36 touch-manipulation items-center gap-2 text-sm whitespace-nowrap text-foreground outline-none select-none",
    "data-placeholder:text-muted-foreground",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground",
  ].join(" "),
  {
    variants: {
      variant: {
        default: "active:border-[var(--fs-edge-focus,var(--field-edge-focus))]",
        outline: "active:border-[var(--fs-edge-focus,var(--field-edge-focus))]",
        display: "active:border-[var(--fs-edge-focus,var(--field-edge-focus))]",
        raised: [
          selectTriggerFinishLayerClass,
          "origin-(--interaction-transform-origin) transition-[translate,scale,background-color,border-color,box-shadow,opacity] duration-(--motion-spring-duration) ease-(--motion-spring)",
          "hover:brightness-[1.12] motion-safe:active:translate-y-(--interaction-press-translate) motion-safe:active:scale-(--interaction-press-scale) active:brightness-100 active:shadow-(--control-shadow-press) active:duration-(--motion-press-duration) active:ease-(--motion-ease-out)",
          "motion-reduce:transform-none motion-reduce:translate-none motion-reduce:scale-none motion-reduce:transition-none",
        ].join(" "),
        ghost:
          "rounded-control border border-transparent bg-transparent transition-[background-color,opacity] duration-(--motion-duration-fast) ease-(--motion-ease-out) hover:bg-foreground/7 focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-offset-(--focus-ring-offset) focus-visible:outline-focus-ring focus-visible:outline-solid active:bg-foreground/10 data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-(--disabled-opacity) data-invalid:border-destructive-text motion-reduce:transition-none",
      },
      size: {
        sm: "min-h-(--control-height-sm) px-[calc(var(--control-padding-x)-0.25rem)] text-ui",
        default: "min-h-(--control-height) px-(--control-padding-x)",
        lg: "min-h-(--control-height-lg) px-[calc(var(--control-padding-x)+0.25rem)] text-base",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
const StaticSelectValueContext = React.createContext<unknown>(undefined);
type SelectInteraction = "mouse" | "touch" | "pen" | "keyboard" | "";
type SelectFinalFocus =
  | boolean
  | HTMLElement
  | React.RefObject<HTMLElement | null>
  | ((closeType: SelectInteraction) => void | boolean | HTMLElement | null);
const SelectContext = React.createContext<{
  trigger: React.RefObject<HTMLButtonElement | null>;
  finalFocus: React.RefObject<SelectFinalFocus | undefined>;
  id?: string;
  highlightItemOnHover: boolean;
  appearance: "default" | "compact" | "ghost";

  motion?: MotionPreference;
} | null>(null);
type WithoutItems<P> = P extends unknown ? Omit<P, "items"> : never;
function Select<T = string, Multiple extends boolean | undefined = false>({
  staticFrame = false,
  container,
  items,
  modal = true,
  inputRef,
  id,
  highlightItemOnHover = true,
  appearance = "default",
  onOpenChange,
  onOpenChangeComplete,
  controller,
  actionsRef,

  motion,
  ...props
}: WithoutItems<SelectPrimitive.SelectProps<T, Multiple>> & {
  motion?: MotionPreference;
  items?: Readonly<NonNullable<SelectPrimitive.SelectProps<T, Multiple>["items"]>>;
  inputRef?: React.Ref<HTMLTextAreaElement>;
  actionsRef?: React.Ref<PopupActions>;
  id?: string;
  highlightItemOnHover?: boolean;
  appearance?: "default" | "compact" | "ghost";
  staticFrame?: boolean;
}) {
  const scopedContainer = usePortalContainer();
  const [ownController] = React.useState(() =>
    SelectPrimitive.createSelectController<T, Multiple>(),
  );
  usePopupActions(controller ?? ownController, actionsRef);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const finalFocus = React.useRef<SelectFinalFocus | undefined>(undefined);
  const closeType = React.useRef<SelectInteraction>("");
  React.useImperativeHandle(
    inputRef,
    () => trigger.current?.nextElementSibling as HTMLTextAreaElement,
    [],
  );
  const context = React.useMemo(
    () => ({
      trigger,
      finalFocus,
      id,
      highlightItemOnHover,
      appearance,

      motion,
    }),
    [id, highlightItemOnHover, appearance, motion],
  );
  return (
    <SelectContext.Provider value={context}>
      <StaticSelectValueContext.Provider value={props.value ?? props.defaultValue}>
        <StaticPopupAnchor active={staticFrame}>
          <SelectPrimitive.Select<T, Multiple>
            {...({
              ...props,
              items: items && [...items],
              modal,
              controller: controller ?? (actionsRef ? ownController : undefined),
              container: container ?? scopedContainer,
              onOpenChange: (next, details) => {
                if (!next) {
                  const event = details.event;
                  closeType.current =
                    event instanceof KeyboardEvent
                      ? "keyboard"
                      : event instanceof PointerEvent
                        ? ["mouse", "pen", "touch"].includes(event.pointerType)
                          ? (event.pointerType as SelectInteraction)
                          : ""
                        : event instanceof MouseEvent
                          ? "mouse"
                          : "";
                }
                onOpenChange?.(next, details);
              },
              onOpenChangeComplete: (next) => {
                if (!next && trigger.current) {
                  const requested = finalFocus.current;
                  const target =
                    typeof requested === "function"
                      ? requested(closeType.current)
                      : typeof requested === "object" && "current" in requested
                        ? requested.current
                        : requested;
                  const doc = trigger.current.ownerDocument;
                  if (doc.activeElement === trigger.current || doc.activeElement === doc.body) {
                    if (target instanceof HTMLElement) target.focus({ preventScroll: true });
                    else if (
                      target === false ||
                      (typeof requested === "function" && target === undefined)
                    )
                      trigger.current.blur();
                  }
                }
                onOpenChangeComplete?.(next);
              },
            } as SelectPrimitive.SelectProps<T, Multiple>)}
          />
        </StaticPopupAnchor>
      </StaticSelectValueContext.Provider>
    </SelectContext.Provider>
  );
}
function SelectGroup({ ...props }: React.ComponentProps<typeof SelectPrimitive.SelectGroup>) {
  if (useInStaticPopup()) {
    return (
      <div role="group" data-slot="select-group" className={staticClass(props.className)}>
        {props.children as React.ReactNode}
      </div>
    );
  }
  return <SelectPrimitive.SelectGroup {...props} />;
}
function SelectValue({
  className,
  ref,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.SelectValue>) {
  const own = React.useRef<HTMLSpanElement>(null);
  const { motion } = useMotion(React.useContext(SelectContext)?.motion);
  // The chosen text comes in from a little below. A change on its way goes on from where it is.
  React.useEffect(() => {
    const element = own.current;
    if (!element || motion.config.reducedMotion) return;
    let text = element.textContent;
    let entry: Animation | undefined;
    const observer = new MutationObserver(() => {
      if (element.textContent === text) return;
      text = element.textContent;
      const moving = entry?.playState === "running";
      const { opacity, translate } = getComputedStyle(element);
      entry?.cancel();
      entry = element.animate(
        [
          moving ? { opacity, translate } : { opacity: 0, translate: "0 0.3em" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: motion.scaleDuration(180), easing: motion.easeCss },
      );
    });
    observer.observe(element, { subtree: true, childList: true, characterData: true });
    return () => {
      observer.disconnect();
      entry?.cancel();
    };
  }, [motion]);
  return (
    <SelectPrimitive.SelectValue
      ref={useComposedRefs(own, ref)}
      className={cn("min-w-0 flex-1 truncate text-start", className)}
      {...props}
    />
  );
}
function SelectTrigger({
  className,
  size: sizeProp,
  variant: variantProp,
  appearance: appearanceProp,
  readout,
  loading = false,
  children,
  style,
  ref,
  id,
  nativeButton = true,

  motion,
  ...props
}: Omit<React.ComponentProps<typeof SelectPrimitive.SelectTrigger>, "children"> & {
  children?: React.ReactNode;
} & NativeButtonOption &
  VariantProps<typeof selectTriggerVariants> & {
    readout?: React.ReactNode;
    loading?: boolean;
    appearance?: "default" | "compact" | "ghost";

    motion?: MotionPreference;
  }) {
  const context = React.useContext(SelectContext);
  const appearance = appearanceProp ?? context?.appearance ?? "default";
  const size = sizeProp ?? (appearance === "compact" ? "sm" : "default");
  const variant = variantProp ?? (appearance === "ghost" ? "ghost" : "default");
  const fieldShell = useFieldInteraction();
  const invalid =
    props["aria-invalid"] === true || props["aria-invalid"] === "true" || fieldShell.invalid;
  const ownRef = React.useCallback(
    (node: HTMLButtonElement | null) => {
      if (context) context.trigger.current = node;
      return () => {
        if (context?.trigger.current === node) context.trigger.current = null;
      };
    },
    [context?.trigger],
  );
  const keyRef = React.useRef<HTMLButtonElement | null>(null);
  const motionChoice = motion ?? context?.motion;

  const { motionStyle } = useMotion(motionChoice);
  const triggerRef = useMergedRef(ownRef, ref);
  return (
    <SelectPrimitive.SelectTrigger
      ref={useComposedRefs(keyRef, triggerRef)}
      id={id ?? context?.id}
      {...useStaticTrigger(withMotionStyle(motionStyle, style))}
      data-size={size}
      data-variant={variant}
      data-appearance={appearance}
      data-field-surface={variant === "ghost" ? undefined : variant}
      data-invalid={invalid || undefined}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      className={cn(
        variant !== "ghost" && fieldSurfaceVariants({ variant }),
        selectTriggerVariants({ variant, size }),
        appearance !== "default" && "min-w-0",
        className,
      )}
      {...(nativeButton ? props : nonNativeButton(props))}
      aria-invalid={invalid || props["aria-invalid"]}
    >
      {children}
      {readout != null && (
        <span
          data-slot="select-readout"
          className="shrink-0 font-mono text-2xs text-muted-foreground tabular-nums"
        >
          {readout}
        </span>
      )}
      {loading ? (
        <span
          aria-hidden="true"
          data-slot="select-busy"
          className="size-2 shrink-0 rounded-full bg-signal shadow-[0_0_8px_var(--signal-glow)]"
        />
      ) : null}
      <span className="flex shrink-0">
        <AppIcon
          name="chevron-down"
          data-field-chevron=""
          className="transition-transform duration-(--motion-spring-duration) ease-(--motion-spring) group-data-open/select-trigger:rotate-180 motion-reduce:transition-none"
        />
      </span>
    </SelectPrimitive.SelectTrigger>
  );
}
const SELECT_POPUP_CLASS = `${floatingPopupClass} relative flex max-h-[var(--select-available-height,var(--available-height))] flex-col max-w-(--available-width) min-w-[max(9rem,var(--anchor-width))] origin-(--transform-origin) transform-gpu overflow-hidden [contain:paint] backface-hidden`;
const SELECT_LIST_CLASS =
  "max-h-[var(--select-available-height,var(--available-height))] min-h-0 shrink overflow-x-hidden overflow-y-auto scroll-py-6 p-1";
function SelectContent({
  className,
  children,
  align = "center",
  side = "bottom",
  sideOffset = 8,
  alignItemWithTrigger = false,
  scrollButtonsKeepMounted = false,
  finalFocus,
  onPointerMoveCapture,
  onPointerOverCapture,
  onKeyDown,

  motion,
  ref,
  ...props
}: Omit<React.ComponentProps<typeof SelectPrimitive.SelectContent>, "children"> & {
  children?: React.ReactNode;
  finalFocus?: SelectFinalFocus;
  scrollButtonsKeepMounted?: boolean;

  motion?: MotionPreference;
}) {
  const context = React.useContext(SelectContext);
  React.useLayoutEffect(() => {
    if (context) context.finalFocus.current = finalFocus;
  }, [context?.finalFocus, finalFocus]);
  const entry = usePopupEntry({
    from: alignItemWithTrigger ? popupEntryFrom : anchoredEntryPose,

    motion: motion ?? context?.motion,
  });
  const popupRef = useMergedRef<HTMLDivElement>(entry.ref, ref);
  const frame = useStaticFrame() ? (
    <StaticPopupFrame
      side={side}
      align={align}
      sideOffset={sideOffset}
      matchAnchorWidth
      className="isolate"
    >
      <div
        data-slot="select-content"
        data-side={side}
        data-align={align}
        data-open=""
        data-entry="instant"
        className={cn(SELECT_POPUP_CLASS, floatingAnimatedPanelClass, staticClass(className))}
      >
        <div role="listbox" className={SELECT_LIST_CLASS}>
          {children}
        </div>
      </div>
    </StaticPopupFrame>
  ) : null;
  return (
    <>
      {frame}
      <SelectPrimitive.SelectContent
        align={align}
        side={side}
        sideOffset={sideOffset}
        alignItemWithTrigger={alignItemWithTrigger}
        ref={popupRef}
        data-animation-engine={entry.engine}
        data-entry={entry.mode}
        className={cn(
          nativePopoverResetClass,
          SELECT_POPUP_CLASS,
          "[--select-available-height:var(--available-height)]",
          floatingAnimatedPanelClass,
          className,
        )}
        {...props}
        onPointerMoveCapture={(event) => {
          onPointerMoveCapture?.(event);
          if (context?.highlightItemOnHover === false) event.stopPropagation();
        }}
        onPointerOverCapture={(event) => {
          onPointerOverCapture?.(event);
          if (context?.highlightItemOnHover === false) event.stopPropagation();
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          const popup = event.currentTarget;
          requestAnimationFrame(() =>
            popup
              .querySelector("[role=option][data-highlighted]")
              ?.scrollIntoView({ block: "nearest" }),
          );
        }}
        style={withMotionStyle(entry.motionStyle, props.style)}
      >
        <SelectScrollUpButton keepMounted={scrollButtonsKeepMounted} />
        <SelectPrimitive.SelectList className={SELECT_LIST_CLASS}>
          {children}
        </SelectPrimitive.SelectList>
        <SelectScrollDownButton keepMounted={scrollButtonsKeepMounted} />
      </SelectPrimitive.SelectContent>
    </>
  );
}
function SelectLabel({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.SelectGroupLabel>) {
  if (useInStaticPopup()) {
    return (
      <div
        data-slot="select-group-label"
        className={cn(floatingLabelClass, staticClass(className))}
      >
        {props.children as React.ReactNode}
      </div>
    );
  }
  return (
    <SelectPrimitive.SelectGroupLabel className={cn(floatingLabelClass, className)} {...props} />
  );
}
function SelectItem({
  className,
  children,
  value = null,
  label,
  icon,
  description,
  shortcut,
  preview,
  ...props
}: Omit<React.ComponentProps<typeof SelectPrimitive.SelectItem>, "children" | "value"> & {
  children?: React.ReactNode;
  value?: unknown;
  icon?: React.ReactNode;
  description?: React.ReactNode;
  shortcut?: React.ReactNode;
  preview?: React.ReactNode;
}) {
  const rootValue = React.useContext(StaticSelectValueContext);
  const light = (
    <span aria-hidden="true" data-slot="select-item-mark" className={SELECT_ITEM_LIGHT_CLASS} />
  );
  const adornment = (
    <>
      {shortcut != null && (
        <span
          data-slot="select-item-shortcut"
          className="shrink-0 font-mono text-xs text-muted-foreground"
        >
          {shortcut}
        </span>
      )}
      {preview != null && (
        <span data-slot="select-item-preview" className="shrink-0" aria-hidden="true">
          {preview}
        </span>
      )}
    </>
  );
  const leading = icon != null && (
    <span data-slot="select-item-icon" className="shrink-0" aria-hidden="true">
      {icon}
    </span>
  );
  if (useInStaticPopup()) {
    const chosen = rootValue !== undefined && rootValue === value;
    return (
      <div
        data-slot="select-item"
        data-selected={chosen ? "" : undefined}
        data-highlighted={chosen ? "" : undefined}
        data-disabled={props.disabled ? "" : undefined}
        className={cn(SELECT_ITEM_CLASS, staticClass(className))}
      >
        {light}
        {leading}
        <div className="min-w-0 flex-1">
          <div className="truncate">{children as React.ReactNode}</div>
          {description != null && (
            <div
              data-slot="select-item-description"
              className="text-xs font-normal text-muted-foreground"
            >
              {description}
            </div>
          )}
        </div>
        {adornment}
      </div>
    );
  }
  return (
    <SelectPrimitive.SelectItem
      value={value}
      label={
        label ??
        (typeof children === "string" || typeof children === "number"
          ? String(children)
          : undefined)
      }
      className={cn(SELECT_ITEM_CLASS, className)}
      {...props}
    >
      {light}
      {leading}
      <div className="min-w-0 flex-1">
        <SelectPrimitive.SelectItemText className="block truncate">
          {children}
        </SelectPrimitive.SelectItemText>
        {description != null && (
          <div
            data-slot="select-item-description"
            className="text-xs font-normal text-muted-foreground"
          >
            {description}
          </div>
        )}
      </div>
      {adornment}
    </SelectPrimitive.SelectItem>
  );
}
const SELECT_ITEM_CLASS = `group/item relative flex w-full cursor-default items-center gap-2 rounded-[calc(var(--radius-popup)-(--spacing(1)))] min-h-(--row-height) px-2 py-1 text-ui outline-none has-[[data-slot=select-item-description]]:py-2 select-none data-disabled:pointer-events-none data-disabled:text-muted-foreground data-disabled:opacity-[max(var(--disabled-opacity),0.65)] ${floatingHoverClass} ${floatingPressClass} data-selected:bg-accent-tint data-selected:font-semibold [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground`;
const SELECT_ITEM_LIGHT_CLASS =
  "size-[5px] shrink-0 rounded-full bg-signal opacity-0 transition-[opacity] duration-(--motion-duration-fast) ease-(--motion-ease-out) group-data-selected/item:opacity-100 group-data-selected/item:shadow-[0_0_9px_var(--signal-glow)] motion-reduce:transition-none";
function SelectSeparator({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof SelectPrimitive.SelectSeparator> & FloatingSeparatorOption) {
  const line = cn("pointer-events-none", floatingSeparatorClass(orientation), "bg-border/50");
  if (useInStaticPopup()) {
    return (
      <div
        data-slot="select-separator"
        data-orientation={orientation}
        className={cn(line, staticClass(className))}
      />
    );
  }
  return (
    <SelectPrimitive.SelectSeparator
      data-orientation={orientation}
      className={cn(line, className)}
      {...props}
    />
  );
}
type SelectScrollButtonOption = {
  keepMounted?: boolean;
};
const FLOATING_ARROW_CLASS = "absolute inset-x-0 z-(--layer-raised) bg-popover";
const KEPT_ARROW_CLASS = "[&[hidden]]:opacity-(--disabled-opacity)";
const keepArrow = (node: HTMLElement | null) => {
  node?.style.setProperty("display", "flex", "important");
  return () => node?.style.removeProperty("display");
};
const leaveArrow = () => {};
function SelectScrollUpButton({
  className,
  keepMounted = false,
  ref,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.SelectScrollUpArrow> & SelectScrollButtonOption) {
  const keptRef = useMergedRef<HTMLDivElement>(keepMounted ? keepArrow : leaveArrow, ref);
  return (
    <SelectPrimitive.SelectScrollUpArrow
      ref={keptRef}
      className={cn(
        "flex cursor-default items-center justify-center py-1 text-muted-foreground",
        keepMounted ? KEPT_ARROW_CLASS : cn(FLOATING_ARROW_CLASS, "top-0"),
        className,
      )}
      {...props}
    >
      <AppIcon name="chevron-up" className="size-4" />
    </SelectPrimitive.SelectScrollUpArrow>
  );
}
function SelectScrollDownButton({
  className,
  keepMounted = false,
  ref,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.SelectScrollDownArrow> & SelectScrollButtonOption) {
  const keptRef = useMergedRef<HTMLDivElement>(keepMounted ? keepArrow : leaveArrow, ref);
  return (
    <SelectPrimitive.SelectScrollDownArrow
      ref={keptRef}
      className={cn(
        "flex cursor-default items-center justify-center py-1 text-muted-foreground",
        keepMounted ? KEPT_ARROW_CLASS : cn(FLOATING_ARROW_CLASS, "bottom-0"),
        className,
      )}
      {...props}
    >
      <AppIcon name="chevron-down" className="size-4" />
    </SelectPrimitive.SelectScrollDownArrow>
  );
}
export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  selectTriggerVariants,
};
