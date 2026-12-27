import * as React from "react";
import { dispatch } from "@ui-sdk/core";
import { renderElement } from "@ui-sdk/react/primitive";
export type PopupActions = {
  close: () => void;
};
export type PopupTriggerDetails = {
  trigger?: HTMLElement;
};
export type PopupTriggerOptions = {
  actionsRef?: React.Ref<PopupActions>;
  triggerId?: string | null;
  defaultTriggerId?: string | null;
};
type TriggerPart = { id?: string; payload?: unknown };
type Attrs = Record<string, unknown>;
export function rewriteAttrs<State extends object>(
  tag: "button" | "div" | "hr",
  rewrite: (attrs: Attrs) => Attrs,
  render: unknown,
  patch?: Partial<State>,
) {
  return (attrs: object, state: State) =>
    renderElement(
      tag,
      rewrite(attrs as Attrs) as never,
      render as never,
      { ...state, ...patch } as never,
    ) as React.ReactElement;
}
type PopupTriggerContextValue = {
  activeId: string | null;
  open: boolean;
  triggers: Map<string, unknown>;
  press: (trigger: HTMLElement, event: Event) => boolean;
  takeOver: (trigger: HTMLElement, event: Event, reason: string) => void;
};
export const PopupTriggerContext = React.createContext<PopupTriggerContextValue | null>(null);
type Controller = {
  open: (options: never) => unknown;
  close: (options?: never) => unknown;
  getPayload?: () => unknown;
};
type OpenChangeDetails = { reason: string; event?: Event; canceled: boolean };
export function usePopupTriggers<Details extends OpenChangeDetails, SDKController extends object>(
  createController: () => SDKController,
  {
    controller,
    open: openProp,
    defaultOpen = false,
    actionsRef,
    triggerId,
    defaultTriggerId = null,
    onOpenChange,
  }: PopupTriggerOptions & {
    controller?: SDKController;
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean, details: Details & PopupTriggerDetails) => void;
  },
) {
  const [ownController] = React.useState(createController);
  const api = (controller ?? ownController) as Controller;
  usePopupActions(api, actionsRef);
  const [ownOpen, setOwnOpen] = React.useState(defaultOpen);
  const open = openProp ?? ownOpen;
  const [ownId, setOwnId] = React.useState(defaultTriggerId);
  const named = triggerId !== undefined || defaultTriggerId !== null;
  const requested = named ? (triggerId === undefined ? ownId : triggerId) : null;
  const [activeId, setActiveId] = React.useState(requested);
  if (open && activeId !== requested) setActiveId(requested);
  const [triggers] = React.useState(() => new Map<string, unknown>());
  const change = (
    next: boolean,
    details: Details & PopupTriggerDetails,
    notify: typeof onOpenChange = onOpenChange,
  ) => {
    details.trigger ??= details.reason.startsWith("trigger-")
      ? triggerOf(details.event?.target, triggers)
      : undefined;
    notify?.(next, details);
    if (details.canceled) return false;
    setOwnOpen(next);
    if (next && details.trigger) setOwnId(details.trigger.id || null);
    return true;
  };
  const latest = React.useRef({ open, activeId, onOpenChange });
  React.useInsertionEffect(() => {
    latest.current = { open, activeId, onOpenChange };
  });
  const value = React.useMemo<PopupTriggerContextValue>(() => {
    const takeOver = (trigger: HTMLElement, event: Event, reason: string) => {
      const options = () => ({ onOpenChange: latest.current.onOpenChange });
      if (!dispatch({ options }, "onOpenChange", true, { reason, event, trigger }))
        setOwnId(trigger.id);
    };
    return {
      activeId,
      open,
      triggers,
      takeOver,
      press(trigger, event) {
        const now = latest.current;
        if (!now.open || now.activeId === null) return false;
        if (now.activeId === trigger.id) api.close({ reason: "trigger-press", event } as never);
        else takeOver(trigger, event, "trigger-press");
        return true;
      },
    };
  }, [activeId, api, open, triggers]);
  React.useEffect(() => {
    if (!open || activeId === null || !triggers.has(activeId)) return;
    const payload = triggers.get(activeId);
    if (api.getPayload?.() !== payload) void api.open({ payload } as never);
  }, [open, activeId, triggers, api]);
  return {
    value,
    change,
    controller: controller ?? (named || actionsRef ? ownController : undefined),
  };
}
export function usePopupActions(controller: object, ref: React.Ref<PopupActions> | undefined) {
  React.useImperativeHandle(ref, () => ({ close: () => void (controller as Controller).close() }), [
    controller,
  ]);
}
function triggerOf(target: EventTarget | null | undefined, triggers: Map<string, unknown>) {
  if (!(target instanceof Element)) return undefined;
  for (let node: Element | null = target; node; node = node.parentElement)
    if (triggers.has(node.id)) return node as HTMLElement;
  return target.closest<HTMLElement>("[data-slot$=-trigger]") ?? undefined;
}
export function usePopupTriggerPart({ id, payload }: TriggerPart) {
  const context = React.useContext(PopupTriggerContext);
  const triggers = context?.triggers;
  React.useEffect(() => {
    if (!triggers || !id) return;
    triggers.set(id, payload);
    return () => void triggers.delete(id);
  }, [triggers, id, payload]);
  const associated = context?.activeId != null && id != null;
  const expanded = associated && context.open && context.activeId === id;
  return {
    render: (render: unknown) =>
      associated
        ? rewriteAttrs<{ open?: boolean }>(
            "button",
            ({ "data-open": _open, "data-closed": _closed, ...attrs }) => ({
              ...attrs,
              ...("aria-haspopup" in attrs && { "aria-expanded": String(expanded) }),
              ...(expanded ? { "data-open": "" } : { "data-closed": "" }),
            }),
            render,
            { open: expanded },
          )
        : render,
    press: (event: React.SyntheticEvent<HTMLElement>) => {
      if (!id || event.defaultPrevented) return;
      if (context?.press(event.currentTarget, event.nativeEvent)) event.preventDefault();
    },
    reach: (
      event: React.SyntheticEvent<HTMLElement>,
      reason: "trigger-hover" | "trigger-focus",
    ) => {
      if (associated && context.open && context.activeId !== id)
        context.takeOver(event.currentTarget, event.nativeEvent, reason);
    },
  };
}
export type NativeButtonOption = {
  nativeButton?: boolean;
};
const byId = (id: string) => `[id="${id.replace(/["\\]/g, "\\$&")}"]`;
export function usePopupContentTrigger() {
  const id = React.useContext(PopupTriggerContext)?.activeId;
  return id == null
    ? {}
    : { anchor: byId(id), finalFocus: () => document.getElementById(id) ?? undefined };
}
export function nonNativeButton<
  Props extends {
    render?: unknown;
    disabled?: boolean;
    onClick?: React.MouseEventHandler<never>;
    onKeyDown?: React.KeyboardEventHandler<never>;
  },
>(props: Props, keys = false): Props {
  const onKeyDown = props.onKeyDown as React.KeyboardEventHandler | undefined;
  return {
    ...props,
    ...(props.disabled && { onClick: (event: React.MouseEvent) => event.preventDefault() }),
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
      onKeyDown?.(event);
      const element = event.currentTarget;
      if (!keys || (event.key !== "Enter" && event.key !== " ")) return;
      if (event.defaultPrevented || event.target !== element || element.matches("a[href]")) return;
      event.preventDefault();
      if (!event.repeat) element.click();
    },
    render: rewriteAttrs<object>(
      "div",
      ({ type: _type, disabled, ...attrs }) => ({
        role: "button",
        ...attrs,
        tabIndex: disabled === undefined || disabled === false ? 0 : -1,
        "aria-disabled": props.disabled || undefined,
      }),
      props.render,
    ),
  } as Props;
}
