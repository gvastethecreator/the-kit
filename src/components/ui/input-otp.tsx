"use client";
import "@/lib/material.css";
import "@/lib/field-skin.css";
import "./input-otp.css";
import * as React from "react";
import * as Primitive from "@ui-sdk/react/otp-input";
import { useFieldControl } from "@ui-sdk/react/field";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import { useComposedRefs } from "@/lib/compose-refs";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";
import { useLatest } from "@/hooks/use-latest";
export { createOTPInputController, OTPInputGroup as InputOTPGroup } from "@ui-sdk/react/otp-input";

type RootProps = React.ComponentProps<typeof Primitive.OTPInput>;
type Commit = NonNullable<RootProps["onValueCommit"]>;

interface OTPContextValue {
  skin?: "instrument";
  variant?: InputOTPProps["variant"];
  size: "sm" | "default" | "lg";
  mask: boolean;
  indicator: boolean;
  readOnly: boolean;
  invalid: boolean;
  dressed: boolean;
}
const OTPContext = React.createContext<OTPContextValue>({
  size: "default",
  mask: false,
  indicator: false,
  readOnly: false,
  invalid: false,
  dressed: false,
});

export type InputOTPProps = Omit<RootProps, "maxLength" | "children"> & {
  maxLength?: number;
  /** The same as `maxLength`. */
  length?: number;
  /** Its own groups, places and separators. Without them it draws `length` places. */
  children?: React.ReactNode;
  /** How many places go together, such as 3 for `482–913`. */
  groupSize?: number;
  /** `flat` is the look of the-kit. In `instrument` every place is a small well. */
  skin?: ControlSkin;
  /** What every place is made of. The same surfaces as the other fields. */
  variant?: "default" | "outline" | "ghost" | "raised" | "glass" | "display";
  size?: "sm" | "default" | "lg";
  /** Draws points and not what somebody types. */
  mask?: boolean;
  /** A small light under each place. They all light when the code is complete. */
  indicator?: boolean;
  /** What it takes: digits, letters or both. The same as a named `pattern`. */
  validationType?: "numeric" | "alpha" | "alphanumeric" | "none";
  /** Changes what arrives before it is in the code, such as to capitals. */
  normalizeValue?: (value: string) => string;
  /** Something that arrived does not fit. */
  onValueInvalid?: (
    value: string,
    details: { reason: "input-change" | "input-paste"; event: Event },
  ) => void;
  onValueComplete?: Commit;
  /** Sends its form when the code is complete. */
  autoSubmit?: boolean;
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
};

const NOT = { numeric: /[^0-9]/g, alpha: /[^a-zA-Z]/g, alphanumeric: /[^a-zA-Z0-9]/g, none: null };
const PATTERN = {
  numeric: "digits",
  alpha: "letters",
  alphanumeric: "alphanumeric",
  none: /[^\s]/u,
} as const;

export function InputOTP({
  length,
  maxLength = length ?? 6,
  children,
  groupSize,
  skin: ownSkin,
  variant,
  size = "default",
  mask = false,
  indicator = false,
  validationType,
  normalizeValue,
  onValueInvalid,
  onValueComplete,
  autoSubmit = false,
  animationEngine,
  motion,
  pattern,
  controller,
  value,
  defaultValue,
  onValueCommit,
  style,
  ref,
  ...props
}: InputOTPProps) {
  const chosen = useControlSkin(ownSkin);
  const skin = chosen === "instrument" ? chosen : undefined;
  const { motionStyle } = useMotion(motion);
  const element = React.useRef<HTMLDivElement>(null);
  const { root } = useEngineTransitions<HTMLDivElement>(
    animationEngine,
    useComposedRefs(ref as React.Ref<HTMLDivElement>, element),
  );
  const [ownController] = React.useState(Primitive.createOTPInputController);
  const driver = controller ?? ownController;
  const field = useFieldControl();
  const wrong =
    props["aria-invalid"] ??
    (field?.props({}) as React.AriaAttributes | undefined)?.["aria-invalid"];
  const invalid = wrong === true || wrong === "true";
  // The code that is there at first does not come in.
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => setReady(true), []);

  const not = validationType ? NOT[validationType] : null;
  const clean = (raw: string) => {
    const bare = raw.replace(/\s/g, "");
    const fits = (text: string) => (not ? text.replace(not, "") : text);
    const kept = fits(bare);
    const own = normalizeValue?.(kept) ?? kept;
    const next = Array.from(fits(own)).slice(0, maxLength).join("");
    return {
      next,
      refused: kept.length < bare.length || own.length < kept.length || next.length < own.length,
    };
  };
  const input = () =>
    element.current?.querySelector<HTMLInputElement>('input[data-slot="otp-input-control"]');
  // What the primitive does not know: a value that changes on its way in, and one that does not fit.
  const arrives = useLatest(
    (
      raw: string,
      event: Event,
      target: HTMLInputElement,
      reason: "input-change" | "input-paste",
    ) => {
      if (target.disabled || target.readOnly) return;
      const { next, refused } = clean(raw);
      if (refused) onValueInvalid?.(raw, { reason, event });
      if (next === raw || !normalizeValue) return;
      event.preventDefault();
      event.stopPropagation();
      if (!next) return;
      const start = target.selectionStart ?? target.value.length;
      const whole =
        next.length === maxLength
          ? next
          : clean(
              target.value.slice(0, start) +
                next +
                target.value.slice(target.selectionEnd ?? start),
            ).next;
      driver.setValue(whole, {
        reason: reason === "input-paste" ? "paste" : "input-change",
        event,
      });
    },
  );
  const watches = Boolean(normalizeValue || onValueInvalid);
  React.useEffect(() => {
    const node = element.current;
    if (!node || !watches) return undefined;
    const gone = new AbortController();
    const options = { capture: true, signal: gone.signal };
    node.addEventListener(
      "beforeinput",
      (event) => {
        if (!event.data || event.isComposing || event.inputType === "insertFromPaste") return;
        if (event.target instanceof HTMLInputElement)
          arrives.current(event.data, event, event.target, "input-change");
      },
      options,
    );
    node.addEventListener(
      "paste",
      (event) => {
        if (event.target instanceof HTMLInputElement)
          arrives.current(
            event.clipboardData?.getData("text/plain") ?? "",
            event,
            event.target,
            "input-paste",
          );
      },
      options,
    );
    return () => gone.abort();
  }, [watches, arrives]);
  React.useLayoutEffect(() => {
    const control = input();
    if (control) control.type = mask ? "password" : "text";
  });

  const dressed = Boolean(
    skin || variant || mask || indicator || size !== "default" || animationEngine,
  );
  const context = React.useMemo(
    () => ({
      skin,
      variant,
      size,
      mask,
      indicator,
      readOnly: Boolean(props.readOnly),
      invalid,
      dressed,
    }),
    [skin, variant, size, mask, indicator, props.readOnly, invalid, dressed],
  );
  const perGroup = groupSize && groupSize > 0 ? Math.floor(groupSize) || 1 : maxLength;
  return (
    <OTPContext.Provider value={context}>
      <Primitive.OTPInput
        {...(skin ? { dir: "ltr" } : null)}
        {...props}
        {...root}
        maxLength={maxLength}
        controller={driver}
        pattern={pattern ?? (validationType ? PATTERN[validationType] : undefined)}
        value={value === undefined ? undefined : normalizeValue ? clean(value).next : value}
        defaultValue={
          defaultValue !== undefined && normalizeValue ? clean(defaultValue).next : defaultValue
        }
        onValueCommit={(code, details) => {
          onValueCommit?.(code, details);
          if (code.length !== maxLength) return;
          onValueComplete?.(code, details);
          if (autoSubmit) queueMicrotask(() => input()?.form?.requestSubmit());
        }}
        data-skin={skin}
        data-machined={skin ? "" : undefined}
        data-size={size === "default" ? undefined : size}
        data-indicator={indicator ? "" : undefined}
        data-readonly={props.readOnly ? "" : undefined}
        data-invalid={invalid ? "" : undefined}
        data-ready={ready ? "" : undefined}
        style={
          motion === undefined || typeof style === "function" ? style : { ...motionStyle, ...style }
        }
      >
        {children
          ? numbered(children)
          : Array.from({ length: Math.ceil(maxLength / perGroup) }, (_, group) => (
              <React.Fragment key={group}>
                {group ? <InputOTPSeparator /> : null}
                <Primitive.OTPInputGroup>
                  {Array.from(
                    { length: Math.min(perGroup, maxLength - group * perGroup) },
                    (_place, offset) => (
                      <InputOTPSlot key={offset} index={group * perGroup + offset} />
                    ),
                  )}
                </Primitive.OTPInputGroup>
              </React.Fragment>
            ))}
      </Primitive.OTPInput>
    </OTPContext.Provider>
  );
}

/** Gives its number to each place that does not say it, in the order they are written. */
function numbered(nodes: React.ReactNode): React.ReactNode {
  let index = 0;
  const visit = (children: React.ReactNode): React.ReactNode =>
    React.Children.map(children, (child) => {
      if (!React.isValidElement<{ children?: React.ReactNode; index?: number }>(child))
        return child;
      if (child.type === InputOTPSlot) {
        const own = child.props.index ?? index;
        index = own + 1;
        return React.cloneElement(child, { index: own });
      }
      return child.props.children && typeof child.props.children !== "function"
        ? React.cloneElement(child, {}, visit(child.props.children))
        : child;
    });
  return visit(nodes);
}

export function InputOTPSlot({
  index = 0,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Primitive.OTPInputSlot>, "index"> & { index?: number }) {
  const { skin, variant, size, mask, indicator, readOnly, invalid, dressed } =
    React.useContext(OTPContext);
  if (!dressed)
    return (
      <Primitive.OTPInputSlot {...props} index={index}>
        {children}
      </Primitive.OTPInputSlot>
    );
  return (
    <Primitive.OTPInputSlot
      {...props}
      index={index}
      data-field-box={skin || variant ? "" : undefined}
      data-skin={skin}
      data-size={size === "default" ? undefined : size}
      data-surface={variant === "default" ? undefined : variant}
      data-readonly={readOnly && skin ? "" : undefined}
      data-invalid={invalid ? "" : undefined}
    >
      {(state) => (
        <>
          {typeof children === "function" ? (
            children(state)
          ) : children !== undefined ? (
            children
          ) : state.char ? (
            <span key={state.char} data-slot="input-otp-character">
              {mask ? "•" : state.char}
            </span>
          ) : state.hasFakeCaret ? (
            <span data-slot="input-otp-caret" aria-hidden="true" />
          ) : null}
          {indicator ? <span data-slot="input-otp-led" aria-hidden="true" /> : null}
        </>
      )}
    </Primitive.OTPInputSlot>
  );
}

/** What goes between two groups: a short line, or what one puts in it. */
export function InputOTPSeparator({
  children,
  ...props
}: React.ComponentProps<typeof Primitive.OTPInputSeparator>) {
  return (
    <Primitive.OTPInputSeparator {...props}>
      {children ?? <span data-slot="input-otp-line" aria-hidden="true" />}
    </Primitive.OTPInputSeparator>
  );
}
