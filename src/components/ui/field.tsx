"use client";
import "./field.css";
import * as React from "react";
import {
  Field as SDKField,
  FieldLabel as SDKFieldLabel,
  FieldDescription as SDKFieldDescription,
  FieldError as SDKFieldError,
  FieldSet as SDKFieldSet,
  FieldLegend as SDKFieldLegend,
  FieldGroup as SDKFieldGroup,
  type FieldState as SDKFieldState,
  type ValidityKey,
} from "@ui-sdk/react/field";
import { renderElement } from "@ui-sdk/react/primitive";
import { cva, type VariantProps } from "class-variance-authority";
import { useComposedRefs } from "@/lib/compose-refs";
import {
  useAnimationEngine,
  useEnginePlayer,
  useIsomorphicLayoutEffect,
  withMotionStyle,
} from "@/lib/animation";
import type { MotionPreference } from "@/lib/animation/motion";
import {
  FieldInteractionContext,
  interactionAttributes,
  type FieldInteraction,
} from "@/lib/field-control";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
function isHydratingPrerender() {
  return (
    typeof document !== "undefined" &&
    document.documentElement.hasAttribute("data-prerender") &&
    !document.documentElement.hasAttribute("data-hydrated")
  );
}
const fieldVariants = cva(
  [
    "group/field flex w-full gap-(--field-gap) data-disabled:opacity-(--disabled-opacity)",
    "[&>:is([data-slot=field-description],[data-slot=field-error])+:is([data-slot=field-description],[data-slot=field-error])]:-mt-[calc(var(--field-gap)-var(--space-1))]",
  ],
  {
    variants: {
      orientation: {
        vertical: "flex-col [&>*:not([popover])]:w-full [&>.sr-only]:w-auto",
        horizontal: [
          "flex-row items-center gap-3",
          "[&>[data-slot=field-label]]:flex-auto",
          "has-[>[data-slot=field-content]]:items-start",
          "has-[>[data-slot=field-content]]:[&>[role=checkbox][data-size=sm]]:mt-0.5",
          "has-[>[data-slot=field-content]]:[&>[role=checkbox][data-size=md]]:mt-px",
          "has-[>[data-slot=field-content]]:[&>[role=radio]]:mt-px",
          "has-[>[data-slot=field-content]]:[&>[role=checkbox][data-size=lg]]:-mt-0.5",
          "has-[>[data-slot=field-content]]:[&>[role=switch][data-size=default]]:-mt-0.5",
          "has-[>[data-slot=field-content]]:[&>[role=switch][data-size=lg]]:-mt-[calc((--spacing(8)_-_--spacing(5))/2)]",
        ],
        responsive: [
          "flex-col @md/field-group:flex-row @md/field-group:items-center @md/field-group:gap-3 @md/field-group:[&>*]:w-auto [&>*:not([popover])]:w-full [&>.sr-only]:w-auto",
          "@md/field-group:[&>[data-slot=field-label]]:flex-auto",
          "@md/field-group:has-[>[data-slot=field-content]]:items-start",
          "@md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox][data-size=sm]]:mt-0.5",
          "@md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox][data-size=md]]:mt-px",
          "@md/field-group:has-[>[data-slot=field-content]]:[&>[role=radio]]:mt-px",
          "@md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox][data-size=lg]]:-mt-0.5",
          "@md/field-group:has-[>[data-slot=field-content]]:[&>[role=switch][data-size=default]]:-mt-0.5",
          "@md/field-group:has-[>[data-slot=field-content]]:[&>[role=switch][data-size=lg]]:-mt-[calc((--spacing(8)_-_--spacing(5))/2)]",
        ],
      },
    },
    defaultVariants: { orientation: "vertical" },
  },
);
type ValidationMode = "onSubmit" | "onBlur" | "onChange";
type ValidationResult = string | string[] | null | void;
type FieldValidationProps = {
  validate?: (
    value: unknown,
    formValues: Record<string, unknown>,
  ) => ValidationResult | Promise<ValidationResult>;
  validationMode?: ValidationMode;
  validationDebounceTime?: number;
  dirty?: boolean;
  touched?: boolean;
  actionsRef?: React.RefObject<{ validate: () => void } | null>;
  required?: boolean;

  motion?: MotionPreference;
};
type NativeControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
function fieldControls(root: HTMLElement | null): NativeControl[] {
  return Array.from(
    root?.querySelectorAll<NativeControl>("input:not([type=hidden]),textarea,select") ?? [],
  ).filter((control) => control.closest('[data-slot="field"]') === root);
}
function fieldValue(controls: NativeControl[]): unknown {
  const named = controls.filter((control) => control.name);
  const input = named[0] ?? controls[0];
  if (!input) return undefined;
  if (input instanceof HTMLInputElement) {
    if (input.type === "checkbox") return input.checked;
    if (input.type === "radio")
      return (
        controls.find((control) => control instanceof HTMLInputElement && control.checked)?.value ??
        null
      );
    if (input.type === "number") return input.value === "" ? null : input.valueAsNumber;
    const number = input.closest('[data-slot="number-input"]');
    if (number) {
      const canonical = number.querySelector<HTMLInputElement>(
        'input[data-slot="number-input-hidden-input"]',
      );
      const value = canonical?.value ?? input.value;
      return value === "" ? null : Number(value);
    }
  }
  if (input instanceof HTMLSelectElement && input.multiple)
    return Array.from(input.selectedOptions, (option) => option.value);
  return input.value;
}
function formValues(form: HTMLFormElement | null): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  if (!form) return values;
  for (const [name, value] of new FormData(form)) {
    const previous = values[name];
    values[name] =
      previous === undefined
        ? value
        : Array.isArray(previous)
          ? [...previous, value]
          : [previous, value];
  }
  return values;
}
type FieldState = Omit<SDKFieldState, "valid"> & {
  dirty: boolean;
  touched: boolean;
  filled: boolean;
  valid: boolean | null;
};
type FieldPartProps<T extends { className?: unknown; style?: unknown; render?: unknown }> = Omit<
  T,
  "className" | "style" | "render"
> & {
  className?: string | ((state: FieldState) => string | undefined);
  style?: React.CSSProperties | ((state: FieldState) => React.CSSProperties | undefined);
  render?:
    | React.ReactElement
    | ((props: Record<string, unknown>, state: FieldState) => React.ReactElement);
};
function fieldState(
  state: Partial<SDKFieldState>,
  interaction: FieldInteraction | null,
): FieldState {
  return {
    disabled: state.disabled ?? false,
    required: state.required ?? false,
    focused: state.focused ?? false,
    invalid: state.invalid ?? false,
    dirty: interaction?.dirty ?? false,
    touched: interaction?.touched ?? false,
    filled: interaction?.filled ?? false,
    valid: state.invalid
      ? false
      : state.disabled
        ? null
        : state.valid
          ? true
          : interaction?.revealed && interaction.validity
            ? interaction.validity.valid
            : null,
  };
}
function fieldPartProps(
  state: FieldInteraction | null,
  style: React.CSSProperties | ((state: FieldState) => React.CSSProperties | undefined) | undefined,
  render:
    | React.ReactElement
    | ((props: Record<string, unknown>, state: FieldState) => React.ReactElement)
    | undefined,
  motionStyle?: React.CSSProperties,
) {
  return {
    style:
      typeof style === "function"
        ? (value: Partial<SDKFieldState>) =>
            withMotionStyle(motionStyle, style(fieldState(value, state)))
        : withMotionStyle(motionStyle, style),
    render:
      typeof render === "function"
        ? (props: Record<string, unknown>, value: Partial<SDKFieldState>) =>
            render(props, fieldState(value, state))
        : render,
  };
}
function Field({
  className,
  style,
  render,
  orientation = "vertical",
  children,
  validate,
  validationMode = "onSubmit",
  validationDebounceTime = 0,
  dirty: controlledDirty,
  touched: controlledTouched,
  actionsRef,

  motion,
  invalid,
  disabled,
  required: requiredProp = false,
  ref,
  ...props
}: FieldPartProps<React.ComponentProps<typeof SDKField>> &
  FieldValidationProps &
  VariantProps<typeof fieldVariants>) {
  const { effectiveAnimationEngine: engine, motionStyle } = useAnimationEngine(undefined, {
    motion,
  });
  const root = React.useRef<HTMLDivElement>(null);
  const initial = React.useRef<unknown>(undefined);
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const generation = React.useRef(0);
  const submitted = React.useRef(false);
  const customControl = React.useRef<NativeControl | null>(null);
  const [dirty, setDirty] = React.useState(false);
  const [touched, setTouched] = React.useState(false);
  const [filled, setFilled] = React.useState(false);
  const [messages, setMessages] = React.useState<string[]>([]);
  const [revealed, setRevealed] = React.useState(false);
  const [validity, setValidity] = React.useState<ValidityState | null>(null);
  const validControl = React.useCallback(
    () => fieldControls(root.current).find((control) => control.willValidate),
    [],
  );
  const snapshot = React.useCallback(() => {
    const control = validControl();
    setValidity(
      control
        ? {
            valid: control.validity.valid,
            badInput: control.validity.badInput,
            customError: control.validity.customError,
            patternMismatch: control.validity.patternMismatch,
            rangeOverflow: control.validity.rangeOverflow,
            rangeUnderflow: control.validity.rangeUnderflow,
            stepMismatch: control.validity.stepMismatch,
            tooLong: control.validity.tooLong,
            tooShort: control.validity.tooShort,
            typeMismatch: control.validity.typeMismatch,
            valueMissing: control.validity.valueMissing,
          }
        : null,
    );
  }, [validControl]);
  const getForm = React.useCallback(
    () =>
      fieldControls(root.current).find((input) => input.form)?.form ??
      root.current?.closest("form") ??
      null,
    [],
  );
  const read = React.useCallback(() => fieldValue(fieldControls(root.current)), []);
  const sync = React.useCallback(() => {
    const value = read();
    setDirty(JSON.stringify(value) !== JSON.stringify(initial.current));
    setFilled(
      value !== undefined &&
        value !== null &&
        value !== "" &&
        value !== false &&
        (!Array.isArray(value) || value.length > 0),
    );
  }, [read]);
  const cancel = React.useCallback(() => {
    clearTimeout(timer.current);
    generation.current++;
  }, []);
  const apply = React.useCallback(
    (result: ValidationResult) => {
      const next = (Array.isArray(result) ? result : result ? [result] : []).filter(Boolean);
      const control = validControl();
      if (customControl.current && customControl.current !== control)
        customControl.current.setCustomValidity("");
      if (control && (next.length || customControl.current === control))
        control.setCustomValidity(next.join("\n"));
      customControl.current = next.length ? (control ?? null) : null;
      setMessages(next);
      snapshot();
      return next.length > 0;
    },
    [snapshot, validControl],
  );
  const run = React.useCallback(
    (debounce = false): boolean => {
      cancel();
      if (disabled) return false;
      setRevealed(true);
      if (!validate) {
        snapshot();
        return false;
      }
      const token = generation.current;
      const execute = () => {
        const result = validate(read(), formValues(getForm()));
        if (result instanceof Promise) {
          void result.then(
            (resolved) => {
              if (token === generation.current) apply(resolved);
            },
            () => {},
          );
          return false;
        }
        return token === generation.current && apply(result);
      };
      if (debounce && validationDebounceTime > 0) {
        timer.current = setTimeout(execute, validationDebounceTime);
        return false;
      }
      return execute();
    },
    [apply, cancel, disabled, getForm, read, snapshot, validate, validationDebounceTime],
  );
  React.useImperativeHandle(
    actionsRef,
    () => ({
      validate: () => {
        run();
      },
    }),
    [run],
  );
  const [requiredControl, setRequiredControl] = React.useState(false);
  React.useLayoutEffect(() => {
    initial.current = read();
    sync();
    setRequiredControl(
      fieldControls(root.current).some(
        (control) => control.required || control.getAttribute("aria-required") === "true",
      ),
    );
  }, [read, sync]);
  React.useEffect(() => {
    if (disabled) {
      cancel();
      apply(null);
    }
    return cancel;
  }, [apply, cancel, disabled]);
  React.useEffect(() => {
    const node = root.current;
    const form = getForm();
    if (!node) return;
    const change = () => {
      sync();
      if (revealed) snapshot();
      if (validationMode === "onChange" || (validationMode === "onSubmit" && submitted.current))
        run(true);
    };
    const blur = (event: FocusEvent) => {
      if (event.relatedTarget instanceof Node && node.contains(event.relatedTarget)) return;
      setTouched(true);
      if (validationMode === "onBlur") run();
    };
    let submitAttempt = false;
    const markAttempt = () => {
      if (submitAttempt) return false;
      submitAttempt = true;
      queueMicrotask(() => {
        submitAttempt = false;
      });
      submitted.current = true;
      return true;
    };
    const submit = (event: Event) => {
      markAttempt();
      if (run()) {
        event.preventDefault();
        validControl()?.reportValidity();
      }
    };
    const invalidEvent = (event: Event) => {
      const first = markAttempt();
      if (event.target instanceof Node && node.contains(event.target)) {
        setRevealed(true);
        snapshot();
      }
      if (first && validationMode === "onSubmit") run();
    };
    const reset = () => {
      cancel();
      apply(null);
      submitted.current = false;
      setRevealed(false);
      setTouched(false);
      setTimeout(() => {
        initial.current = read();
        sync();
      });
    };
    node.addEventListener("input", change);
    node.addEventListener("change", change);
    node.addEventListener("focusout", blur);
    (form ?? node).addEventListener("invalid", invalidEvent, true);
    form?.addEventListener("submit", submit, true);
    form?.addEventListener("reset", reset);
    return () => {
      node.removeEventListener("input", change);
      node.removeEventListener("change", change);
      node.removeEventListener("focusout", blur);
      (form ?? node).removeEventListener("invalid", invalidEvent, true);
      form?.removeEventListener("submit", submit, true);
      form?.removeEventListener("reset", reset);
    };
  }, [apply, cancel, getForm, read, run, sync, validationMode, revealed, snapshot]);
  const interaction = React.useMemo(
    () => ({
      dirty: controlledDirty ?? dirty,
      touched: controlledTouched ?? touched,
      filled,
      messages,
      validity,
      revealed,
      invalid:
        invalid === true ||
        (!disabled && revealed && validity?.valid === false) ||
        (messages.length > 0 && !disabled),
      required: requiredProp || requiredControl,
      disabled: !!disabled,

      motion,
    }),
    [
      requiredProp,
      requiredControl,
      controlledDirty,
      dirty,
      controlledTouched,
      touched,
      filled,
      messages,
      validity,
      revealed,
      invalid,
      disabled,

      motion,
    ],
  );
  return (
    <FieldInteractionContext.Provider value={interaction}>
      <SDKField
        {...props}
        ref={(element) => {
          root.current = element;
          if (typeof ref === "function") return ref(element);
          if (ref) ref.current = element;
        }}
        disabled={disabled}
        invalid={
          invalid === true ||
          (!disabled && revealed && validity?.valid === false) ||
          (messages.length > 0 && !disabled)
            ? true
            : undefined
        }
        data-orientation={orientation}
        data-animation-engine={engine}
        {...interactionAttributes(interaction)}
        {...fieldPartProps(interaction, style, render, motionStyle)}
        className={(state) =>
          cn(
            fieldVariants({ orientation }),
            typeof className === "function" ? className(fieldState(state, interaction)) : className,
          )
        }
      >
        {children}
      </SDKField>
    </FieldInteractionContext.Provider>
  );
}
const fieldLabelVariants = cva(
  "flex w-fit items-center gap-2 select-none peer-disabled:cursor-not-allowed data-disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        default: "text-ui font-normal text-foreground",
        muted: "text-xs text-muted-foreground",
        readout: "text-xs font-normal text-muted-foreground",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export type FieldRequiredMark = "asterisk" | "text" | "none";
function FieldLabel({
  className,
  style,
  render,
  variant = "default",
  children,
  required: requiredProp,
  requiredMark = "asterisk",
  requiredText = "Required",
  optional,
  nativeLabel = true,
  ...props
}: FieldPartProps<React.ComponentProps<typeof SDKFieldLabel>> &
  VariantProps<typeof fieldLabelVariants> & {
    nativeLabel?: boolean;
    required?: boolean;
    requiredMark?: FieldRequiredMark;
    requiredText?: React.ReactNode;
    optional?: React.ReactNode;
  }) {
  const interaction = React.useContext(FieldInteractionContext);
  const required = requiredProp ?? interaction?.required ?? false;
  const asterisk = (inline: boolean) =>
    required && requiredMark === "asterisk" ? (
      <span
        aria-hidden
        data-slot="field-required-mark"
        className={cn("font-medium text-(--field-mark)", inline ? "ms-1" : "-ms-1")}
      >
        *
      </span>
    ) : null;
  const text = (content: React.ReactNode) =>
    typeof content === "string" || typeof content === "number" ? (
      <span data-slot="field-label-text">
        {content}
        {asterisk(true)}
      </span>
    ) : (
      <>
        {content}
        {asterisk(false)}
      </>
    );
  const marks = (
    <>
      {required && requiredMark === "text" ? (
        <span data-slot="field-required-mark" className="text-xs font-normal text-muted-foreground">
          {requiredText}
        </span>
      ) : null}
      {!required && optional ? (
        <span data-slot="field-optional" className="text-xs font-normal text-muted-foreground">
          {optional === true ? "Optional" : optional}
        </span>
      ) : null}
    </>
  );
  return (
    <SDKFieldLabel
      {...interactionAttributes(interaction)}
      data-variant={variant}
      data-required={required || undefined}
      {...fieldPartProps(
        interaction,
        style,
        nativeLabel
          ? render
          : ({ htmlFor: _htmlFor, ...attrs }, state) =>
              renderElement("div", attrs, render as never, state) as React.ReactElement,
      )}
      className={(state) =>
        cn(
          fieldLabelVariants({ variant }),
          typeof className === "function" ? className(fieldState(state, interaction)) : className,
        )
      }
      {...props}
    >
      {typeof children === "function" ? (
        (state: Parameters<typeof children>[0]) => (
          <>
            {text(children(state))}
            {marks}
          </>
        )
      ) : (
        <>
          {text(children)}
          {marks}
        </>
      )}
    </SDKFieldLabel>
  );
}
function FieldDescription({
  className,
  style,
  render,
  ...props
}: FieldPartProps<React.ComponentProps<typeof SDKFieldDescription>>) {
  const interaction = React.useContext(FieldInteractionContext);
  return (
    <SDKFieldDescription
      {...interactionAttributes(interaction)}
      {...fieldPartProps(interaction, style, render)}
      className={(state) =>
        cn(
          "text-xs text-pretty text-muted-foreground",
          "[&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-foreground",
          typeof className === "function" ? className(fieldState(state, interaction)) : className,
        )
      }
      {...props}
    />
  );
}
type FieldErrorProps = Omit<FieldPartProps<React.ComponentProps<typeof SDKFieldError>>, "match"> & {
  match?: boolean | ValidityKey | "valid";
  errors?: Array<{ message?: string } | undefined>;

  motion?: MotionPreference;
};
function FieldError({
  className,
  style,
  render,
  children,
  errors,
  match,

  motion,
  ref,
  ...props
}: FieldErrorProps) {
  const interaction = React.useContext(FieldInteractionContext);
  const player = useEnginePlayer(undefined, motion ?? interaction?.motion);
  const errorRef = React.useRef<HTMLDivElement>(null);
  const composedRef = useComposedRefs(errorRef, ref);
  const lastShownRef = React.useRef<{ node: HTMLElement | null; key: string } | null>(null);
  const stoppedRef = React.useRef(false);
  const messages = [...new Set((errors ?? []).map((error) => error?.message).filter(Boolean))];
  const custom = messages.length ? messages : (interaction?.messages ?? []);
  const content =
    children ??
    (custom.length === 1 ? (
      custom[0]
    ) : custom.length > 1 ? (
      <ul className="ms-4 flex list-disc flex-col gap-1">
        {custom.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    ) : undefined);
  const nativeMatch =
    typeof match === "string" && interaction?.revealed
      ? Boolean(interaction.validity?.[match])
      : match === "valid"
        ? false
        : match;
  const suppressed = Boolean(errors && !messages.length && children == null && match === undefined);
  const errorKey = suppressed
    ? ""
    : [
        custom.join("\n"),
        typeof children === "string" || typeof children === "number"
          ? String(children)
          : children != null
            ? "node"
            : "",
        nativeMatch === true ? "match" : "",
        interaction?.invalid ? "invalid" : "",
      ].join("|");
  useIsomorphicLayoutEffect(() => {
    const el = errorRef.current;
    if (suppressed || !el) {
      lastShownRef.current = null;
      return;
    }
    const previous = lastShownRef.current;
    if (previous && previous.node === el && previous.key === errorKey) {
      if (!stoppedRef.current) return;
      stoppedRef.current = false;
      if (Number(getComputedStyle(el).opacity) > 0.01) {
        player.set(el, { opacity: 1, y: 0 });
        return;
      }
    }
    stoppedRef.current = false;
    lastShownRef.current = { node: el, key: errorKey };
    player.stop(el);
    if (player.reduceMotion || isHydratingPrerender()) {
      player.set(el, { opacity: 1, y: 0 });
      return;
    }
    player.play(
      el,
      { opacity: 0, y: -4 },
      { opacity: 1, y: 0 },
      { duration: 160, ease: "power2.out" },
    );
  }, [
    errorKey,
    suppressed,
    player.engine,
    player.play,
    player.reduceMotion,
    player.set,
    player.stop,
  ]);
  useIsomorphicLayoutEffect(() => {
    const el = errorRef.current;
    return () => {
      player.stop(el);
      stoppedRef.current = true;
    };
  }, [player.stop]);
  if (suppressed) return null;
  return (
    <SDKFieldError
      ref={composedRef}
      {...interactionAttributes(interaction)}
      data-animation-engine={player.engine}
      match={nativeMatch ?? (children != null || messages.length ? true : undefined)}
      {...fieldPartProps(interaction, style, render, player.motionStyle)}
      className={(state) =>
        cn(
          "text-xs font-medium text-destructive-text",
          typeof className === "function" ? className(fieldState(state, interaction)) : className,
        )
      }
      {...props}
    >
      {content}
    </SDKFieldError>
  );
}
function FieldContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="field-content"
      className={cn("flex flex-1 flex-col gap-1", className)}
      {...props}
    />
  );
}
function FieldSet({ className, ...props }: React.ComponentProps<typeof SDKFieldSet>) {
  return (
    <SDKFieldSet
      className={cn(
        "flex min-w-0 flex-col gap-(--field-group-gap) has-[>[data-slot=checkbox-group]]:gap-3 has-[>[data-slot=radio-group]]:gap-3",
        "[&>[data-slot=field-legend]+[data-slot=field-description]]:-mt-[calc(var(--field-group-gap)-var(--space-1))]",
        "has-[>[data-slot=checkbox-group]]:[&>[data-slot=field-legend]+[data-slot=field-description]]:-mt-[calc(--spacing(3)-var(--space-1))]",
        "has-[>[data-slot=radio-group]]:[&>[data-slot=field-legend]+[data-slot=field-description]]:-mt-[calc(--spacing(3)-var(--space-1))]",
        className,
      )}
      {...props}
    />
  );
}
function FieldLegend({
  className,
  variant = "legend",
  ...props
}: React.ComponentProps<typeof SDKFieldLegend> & { variant?: "legend" | "label" }) {
  return (
    <SDKFieldLegend
      data-variant={variant}
      className={cn(
        "float-start w-full",
        variant === "legend"
          ? "type-heading text-md text-balance"
          : "text-xs font-normal text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
function FieldGroup({ className, ...props }: React.ComponentProps<typeof SDKFieldGroup>) {
  return (
    <SDKFieldGroup
      className={cn(
        "@container/field-group flex w-full flex-col gap-(--field-group-gap) [&>[data-slot=field-group]]:gap-(--field-nested-gap)",
        className,
      )}
      {...props}
    />
  );
}
function FieldSeparator({ children, className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="field-separator"
      data-content={!!children}
      className={cn("relative -my-1 h-5", className)}
      {...props}
    >
      <Separator className="absolute inset-0 top-1/2" />
      {children && (
        <span
          data-slot="field-separator-content"
          className="relative mx-auto block w-fit bg-[var(--field-separator-surface,var(--card))] px-2 text-xs font-normal text-muted-foreground"
        >
          {children}
        </span>
      )}
    </div>
  );
}
export {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  fieldLabelVariants,
};
export {
  fieldShellAttributes,
  fieldSurfaceVariants,
  useFieldInteraction,
  useFieldInteractionAttributes,
  type FieldSurface,
} from "@/lib/field-control";
