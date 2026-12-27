"use client";
import "./popover.css";
import * as React from "react";
import * as PopoverPrimitive from "@ui-sdk/react/popover";
import {
  floatingAnimatedPanelClass,
  floatingPopupClass,
  floatingScrollClass,
  nativePopoverResetClass,
  panelTextClass,
} from "@/components/ui/floating-styles";
import {
  StaticButton,
  StaticPopupAnchor,
  StaticPopupFrame,
  useInStaticPopup,
  useStaticTrigger,
  useStaticFrame,
} from "@/components/ui/static-popup";

import { anchoredEntryPose, useMergedRef, usePopupEntry } from "@/lib/animation/popup-entry";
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
type PopoverRootProps = React.ComponentProps<typeof PopoverPrimitive.Popover>;
type PopoverOpenChangeDetails = Parameters<NonNullable<PopoverRootProps["onOpenChange"]>>[1];
function Popover({
  staticFrame = false,
  container,
  controller,
  onOpenChange,
  actionsRef,
  triggerId,
  defaultTriggerId,
  ...props
}: Omit<PopoverRootProps, "onOpenChange"> &
  PopupTriggerOptions & {
    onOpenChange?: (open: boolean, details: PopoverOpenChangeDetails & PopupTriggerDetails) => void;
    staticFrame?: boolean;
  }) {
  const scopedContainer = usePortalContainer();
  const triggers = usePopupTriggers<
    PopoverOpenChangeDetails,
    NonNullable<PopoverRootProps["controller"]>
  >(PopoverPrimitive.createPopoverController, {
    controller,
    open: props.open,
    defaultOpen: props.defaultOpen,
    actionsRef,
    triggerId,
    defaultTriggerId,
    onOpenChange,
  });
  return (
    <StaticPopupAnchor active={staticFrame}>
      <PopupTriggerContext.Provider value={triggers.value}>
        <PopoverHoverContext.Provider value={props.openOnHover ?? false}>
          <PopoverPrimitive.Popover
            container={container ?? scopedContainer}
            {...props}
            controller={triggers.controller}
            onOpenChange={triggers.change}
          />
        </PopoverHoverContext.Provider>
      </PopupTriggerContext.Provider>
    </StaticPopupAnchor>
  );
}
const PopoverHoverContext = React.createContext(false);
type PopoverTriggerProps = React.ComponentProps<typeof PopoverPrimitive.PopoverTrigger> &
  NativeButtonOption;
function PopoverTrigger({
  style,
  nativeButton = true,
  render,
  onClick,
  onPointerEnter,
  ...props
}: PopoverTriggerProps) {
  const trigger = usePopupTriggerPart(props);
  const openOnHover = React.useContext(PopoverHoverContext);
  const part: PopoverTriggerProps = {
    ...props,
    render: trigger.render(render) as typeof render,
    onClick: (event) => {
      onClick?.(event);
      trigger.press(event);
    },
    onPointerEnter: (event) => {
      onPointerEnter?.(event);
      if (openOnHover) trigger.reach(event, "trigger-hover");
    },
  };
  return (
    <PopoverPrimitive.PopoverTrigger
      {...useStaticTrigger(style)}
      {...(nativeButton ? part : nonNativeButton(part))}
    />
  );
}
const POPOVER_PANEL_CLASS = `${floatingPopupClass} flex min-w-40 w-[min(92vw,20rem)] transform-gpu flex-col gap-3 ${floatingScrollClass} p-(--panel-space) [contain:paint] backface-hidden ${panelTextClass}`;
type PopoverContentProps = React.ComponentProps<typeof PopoverPrimitive.PopoverContent> & {
  motion?: MotionPreference;
};
function PopoverContent({
  className,
  side = "bottom",
  align = "center",
  sideOffset = 8,
  anchor,
  finalFocus,
  container,

  motion,
  ref,
  ...props
}: PopoverContentProps) {
  const trigger = usePopupContentTrigger();
  const entry = usePopupEntry({
    from: anchoredEntryPose,

    motion,
  });
  const setRef = useMergedRef(entry.ref, ref);
  if (useStaticFrame()) {
    return (
      <StaticPopupFrame side={side} align={align} sideOffset={sideOffset}>
        <div
          data-slot="popover-content"
          data-name={(props as { "data-name"?: string })["data-name"]}
          data-animation-engine={
            (props as { "data-animation-engine"?: string })["data-animation-engine"] ?? entry.engine
          }
          style={typeof props.style === "object" ? props.style : undefined}
          data-side={side}
          data-align={align}
          data-open=""
          data-entry="instant"
          className={cn(
            floatingAnimatedPanelClass,
            POPOVER_PANEL_CLASS,
            typeof className === "string" ? className : undefined,
          )}
        >
          {props.children as React.ReactNode}
        </div>
      </StaticPopupFrame>
    );
  }
  return (
    <PopoverPrimitive.PopoverContent
      ref={setRef}
      side={side}
      align={align}
      sideOffset={sideOffset}
      anchor={anchor ?? trigger.anchor}
      finalFocus={finalFocus ?? trigger.finalFocus}
      container={container}
      data-animation-engine={entry.engine}
      data-entry={entry.mode}
      className={
        typeof className === "function"
          ? (state) =>
              cn(
                nativePopoverResetClass,
                floatingAnimatedPanelClass,
                POPOVER_PANEL_CLASS,
                className(state),
              )
          : cn(nativePopoverResetClass, floatingAnimatedPanelClass, POPOVER_PANEL_CLASS, className)
      }
      {...props}
      style={withMotionStyle(entry.motionStyle, props.style)}
    />
  );
}
function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="popover-header" className={cn("flex flex-col gap-2", className)} {...props} />
  );
}
const POPOVER_TITLE_CLASS = "type-trim type-heading text-sm text-balance";
const POPOVER_DESCRIPTION_CLASS = "type-trim text-ui text-pretty text-muted-foreground";
function PopoverTitle({
  className,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.PopoverTitle>) {
  if (useInStaticPopup()) {
    return (
      <h2
        data-slot="popover-title"
        className={cn(POPOVER_TITLE_CLASS, typeof className === "string" ? className : undefined)}
      >
        {props.children as React.ReactNode}
      </h2>
    );
  }
  return (
    <PopoverPrimitive.PopoverTitle
      className={
        typeof className === "function"
          ? (state) => cn(POPOVER_TITLE_CLASS, className(state))
          : cn(POPOVER_TITLE_CLASS, className)
      }
      {...props}
    />
  );
}
function PopoverDescription({
  className,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.PopoverDescription>) {
  if (useInStaticPopup()) {
    return (
      <p
        data-slot="popover-description"
        className={cn(
          POPOVER_DESCRIPTION_CLASS,
          typeof className === "string" ? className : undefined,
        )}
      >
        {props.children as React.ReactNode}
      </p>
    );
  }
  return (
    <PopoverPrimitive.PopoverDescription
      className={
        typeof className === "function"
          ? (state) => cn(POPOVER_DESCRIPTION_CLASS, className(state))
          : cn(POPOVER_DESCRIPTION_CLASS, className)
      }
      {...props}
    />
  );
}
function PopoverClose({
  nativeButton = true,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.PopoverClose> & NativeButtonOption) {
  if (useInStaticPopup()) return <StaticButton {...props} />;
  return (
    <PopoverPrimitive.PopoverClose {...(nativeButton ? props : nonNativeButton(props, true))} />
  );
}
export {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
};
