import * as React from "react";
import {
  Combobox as Root,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxClear,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxStatus,
  ComboboxTrigger,
} from "@ui-sdk/react/combobox";
import { useFieldControl } from "@ui-sdk/react/field";
import { Button } from "@/components/ui/button";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";
import type { FieldSurface } from "@/lib/field-control";
import { usePortalContainer } from "@/lib/portal-container";

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  shortcut?: React.ReactNode;
  preview?: React.ReactNode;
  /** More words that find it. */
  keywords?: string[];
  disabled?: boolean;
}
type Row = ComboboxOption & { create?: boolean };

export interface ComboboxFieldBase {
  /** With options as data, the combobox is a whole field with its list. */
  options: readonly ComboboxOption[];
  children?: undefined;
  /** `flat` is the look of the-kit. */
  skin?: ControlSkin;
  variant?: FieldSurface | "glass";
  size?: "sm" | "default" | "lg";
  /** `compact` is small, and `ghost` has no box until it is used. */
  appearance?: "default" | "compact" | "ghost";
  placeholder?: string;
  /** At the start of the field: an icon. */
  leading?: React.ReactNode;
  /** What is typed can be a new value. */
  creatable?: boolean;
  createLabel?: (query: string) => React.ReactNode;
  loading?: boolean;
  loadingLabel?: React.ReactNode;
  /** The options did not arrive. */
  error?: React.ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  emptyLabel?: React.ReactNode;
  renderOption?: (option: ComboboxOption) => React.ReactNode;
  /** A line under the list. */
  footer?: React.ReactNode;
  /** `null` when a server already filters them. */
  filter?: ((option: ComboboxOption, query: string) => boolean) | null;
  inputValue?: string;
  defaultInputValue?: string;
  onInputValueChange?: (query: string) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  clearLabel?: string;
  triggerLabel?: string;
  selectedLabel?: string;
  removeLabel?: (label: string) => string;
  className?: string;
  popupClassName?: string;
  style?: React.CSSProperties;
  ref?: React.Ref<HTMLDivElement>;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  /** What moves its list and its chips: `gsap` for one. The nearest `AnimationProvider` by default. */
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
}
export type ComboboxFieldProps = ComboboxFieldBase &
  (
    | {
        multiple?: false;
        value?: string | null;
        defaultValue?: string | null;
        onValueChange?: (value: string | null) => void;
        maxValues?: undefined;
      }
    | {
        /** Many values, as chips. */
        multiple: true;
        value?: string[];
        defaultValue?: string[];
        onValueChange?: (value: string[]) => void;
        maxValues?: number;
      }
  );

/** Every word has to be somewhere in it. */
function matches(option: ComboboxOption, query: string) {
  const text = [option.label, option.value, option.description, ...(option.keywords ?? [])]
    .join(" ")
    .toLocaleLowerCase();
  return query
    .toLocaleLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

const Cross = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="m4.5 4.5 7 7m0-7-7 7" />
  </svg>
);

/** A chip that arrives later comes in, and the ones that were there do not. */
function Chip({
  option,
  arrives,
  remove,
}: {
  option: Row;
  arrives: React.RefObject<boolean>;
  remove: string;
}) {
  const [added] = React.useState(() => arrives.current);
  return (
    <ComboboxChip value={option} aria-label={option.label} data-added={added || undefined}>
      <span>{option.label}</span>
      <ComboboxChipRemove aria-label={remove}>
        <Cross />
      </ComboboxChipRemove>
    </ComboboxChip>
  );
}

/** A field with its list: one value, many as chips, or new ones. */
export function ComboboxField(props: ComboboxFieldProps) {
  const {
    options,
    skin: ownSkin,
    appearance = "default",
    variant = appearance === "ghost" ? "ghost" : "default",
    size = appearance === "compact" ? "sm" : "default",
    placeholder,
    leading,
    creatable = false,
    createLabel = (query) => `Add “${query}”`,
    loading = false,
    loadingLabel = "Loading…",
    error,
    onRetry,
    retryLabel = "Retry",
    emptyLabel = "No matches",
    renderOption,
    footer,
    filter,
    inputValue,
    defaultInputValue,
    onInputValueChange,
    open,
    defaultOpen,
    onOpenChange,
    disabled: ownDisabled,
    readOnly,
    required,
    name,
    id,
    clearLabel = "Clear",
    triggerLabel = "Show options",
    selectedLabel = "Selected values",
    removeLabel = (label) => `Remove ${label}`,
    className,
    popupClassName,
    style,
    ref,
    animationEngine,
    motion,
  } = props;
  const multiple = props.multiple === true;
  const skin = useControlSkin(ownSkin) === "instrument" ? "instrument" : undefined;
  const { motionStyle } = useMotion(motion);
  const box = React.useRef<HTMLDivElement>(null);
  const compose = React.useCallback(
    (node: HTMLDivElement | null) => {
      box.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  const { root } = useEngineTransitions(animationEngine, compose);
  const { root: popup } = useEngineTransitions<HTMLDivElement>(animationEngine);
  const container = usePortalContainer();
  const field = useFieldControl();
  const disabled = ownDisabled || field?.disabled;
  const said = field?.props({}) as React.AriaAttributes | undefined;
  const failed = error !== undefined && error !== null && error !== false;
  const wrong = props["aria-invalid"] ?? said?.["aria-invalid"];
  const invalid = failed || wrong === true || wrong === "true";

  const listed = (value: string[] | string | null | undefined) =>
    Array.isArray(value) ? value : value ? [value] : [];
  const [kept, setKept] = React.useState(() => listed(props.defaultValue));
  const values = props.value === undefined ? kept : listed(props.value);
  const [created, setCreated] = React.useState<ComboboxOption[]>([]);
  /** The options, and the values that no option has. */
  const known = React.useMemo(() => {
    const all = new Map<string, ComboboxOption>();
    for (const option of [...options, ...created]) all.set(option.value, option);
    for (const value of values) if (!all.has(value)) all.set(value, { value, label: value });
    return all;
  }, [options, created, values]);
  const labelOf = (value: string | undefined) => (value && known.get(value)?.label) || "";
  const first = defaultInputValue ?? (multiple ? "" : labelOf(values[0]));
  const [typed, setTyped] = React.useState(first);
  /** The text is the one of the value until somebody types. */
  const [follows, setFollows] = React.useState(defaultInputValue === undefined);
  const query = inputValue ?? (follows && !multiple ? labelOf(values[0]) : typed);
  const words = query.trim();
  const full = props.maxValues !== undefined && values.length >= props.maxValues;
  const setQuery = (next: string) => {
    setTyped(next);
    if (next !== query) onInputValueChange?.(next);
  };
  const change = (next: string[]) => {
    if (props.value === undefined) setKept(next);
    if (props.multiple) props.onValueChange?.(next);
    else (props.onValueChange as ((value: string | null) => void) | undefined)?.(next[0] ?? null);
  };

  const rows = React.useMemo<Row[]>(() => {
    if (loading || failed) return [];
    const all = [...known.values()];
    // With the name of the value in the field, the list has all of them.
    const chosen = !multiple && values.length > 0 && known.get(values[0]!)?.label === words;
    const found =
      filter === null || !words || chosen
        ? all
        : all.filter((option) => (filter ?? matches)(option, words));
    const exact = all.some(
      (option) => option.label.toLocaleLowerCase() === words.toLocaleLowerCase(),
    );
    return creatable && words && !exact && !full
      ? [...found, { value: words, label: words, create: true }]
      : found;
  }, [creatable, failed, filter, full, known, loading, multiple, values, words]);

  const take = (row: Row) => {
    if (row.create)
      setCreated((old) =>
        old.some((option) => option.value === row.value)
          ? old
          : [...old, { value: row.value, label: row.label }],
      );
    return row.value;
  };

  // Goes back to its first value with the form around it.
  const start = React.useRef({ values: listed(props.defaultValue), text: first });
  const reset = React.useRef(() => {});
  React.useLayoutEffect(() => {
    reset.current = () => {
      change(start.current.values);
      setFollows(defaultInputValue === undefined);
      setQuery(start.current.text);
    };
  });
  React.useEffect(() => {
    const form = box.current?.closest("form");
    if (!form) return;
    let timer = 0;
    // The browser says it before it puts the fields back.
    const wait = () => {
      timer = window.setTimeout(() => reset.current());
    };
    form.addEventListener("reset", wait);
    return () => {
      form.removeEventListener("reset", wait);
      window.clearTimeout(timer);
    };
  }, []);

  const later = React.useRef(false);
  React.useEffect(() => {
    later.current = true;
  }, []);
  const [anchor] = React.useState(() => ({
    getBoundingClientRect: () => box.current?.getBoundingClientRect() ?? new DOMRect(),
  }));

  const input = (
    <ComboboxInput
      id={id}
      placeholder={multiple && values.length > 0 ? undefined : placeholder}
      aria-label={props["aria-label"]}
      aria-labelledby={props["aria-labelledby"]}
      aria-describedby={props["aria-describedby"]}
      aria-invalid={invalid || undefined}
      aria-busy={loading || undefined}
    />
  );
  const chosen = values.map((value) => known.get(value)!) as Row[];
  const inside = (
    <>
      <div
        {...root}
        data-slot="combobox-field"
        data-field-box=""
        data-machined={skin && ""}
        data-skin={skin}
        data-size={size}
        data-surface={variant === "default" ? undefined : variant}
        data-multiple={multiple || undefined}
        data-invalid={invalid || undefined}
        data-readonly={readOnly || undefined}
        data-disabled={disabled || undefined}
        data-loading={loading || undefined}
        className={className}
        style={{ ...motionStyle, ...style } as React.CSSProperties}
        onPointerDown={(event) => {
          // All of the box is the field.
          const { target } = event;
          if (disabled || (target as Element).closest("button, input")) return;
          event.preventDefault();
          event.currentTarget.querySelector("input")?.focus();
        }}
      >
        {leading !== undefined && leading !== null && (
          <span data-slot="combobox-leading">{leading}</span>
        )}
        {multiple ? (
          <ComboboxChips aria-label={values.length > 0 ? selectedLabel : undefined}>
            {chosen.map((option) => (
              <Chip
                key={option.value}
                option={option}
                arrives={later}
                remove={removeLabel(option.label)}
              />
            ))}
            {input}
          </ComboboxChips>
        ) : (
          input
        )}
        <span data-slot="combobox-actions">
          {loading && <span aria-hidden="true" data-slot="combobox-lamp" />}
          {!multiple && (
            <ComboboxClear aria-label={clearLabel}>
              <Cross />
            </ComboboxClear>
          )}
          <ComboboxTrigger aria-label={triggerLabel}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="m4 6.2 4 4 4-4" />
            </svg>
          </ComboboxTrigger>
        </span>
      </div>
      <ComboboxContent
        {...popup}
        anchor={anchor}
        container={container}
        sideOffset={6}
        data-machined={skin && ""}
        data-skin={skin}
        className={popupClassName}
        style={motionStyle as React.CSSProperties}
      >
        {loading || failed ? (
          <ComboboxStatus>
            {loading ? (
              <>
                <span aria-hidden="true" data-slot="combobox-lamp" />
                {loadingLabel}
              </>
            ) : (
              <>
                <span data-slot="combobox-error">{error}</span>
                {onRetry && (
                  <Button
                    skin={skin}
                    animationEngine={animationEngine}
                    motion={motion}
                    size="xs"
                    variant="secondary"
                    onClick={onRetry}
                  >
                    {retryLabel}
                  </Button>
                )}
              </>
            )}
          </ComboboxStatus>
        ) : (
          <>
            <ComboboxEmpty>{emptyLabel}</ComboboxEmpty>
            <ComboboxList>
              {rows.map((option) => (
                <ComboboxItem
                  key={option.create ? `create:${option.value}` : option.value}
                  value={option}
                  disabled={option.disabled}
                  data-create={option.create || undefined}
                >
                  <span aria-hidden="true" data-slot="combobox-item-light" />
                  {option.create ? (
                    <span data-slot="combobox-item-body">{createLabel(option.label)}</span>
                  ) : (
                    <>
                      {option.icon !== undefined && (
                        <span aria-hidden="true" data-slot="combobox-item-icon">
                          {option.icon}
                        </span>
                      )}
                      <span data-slot="combobox-item-body">
                        {renderOption ? (
                          renderOption(option)
                        ) : (
                          <>
                            <span>{option.label}</span>
                            {option.description && (
                              <span data-slot="combobox-item-description">
                                {option.description}
                              </span>
                            )}
                          </>
                        )}
                      </span>
                      {option.shortcut !== undefined && (
                        <span data-slot="combobox-item-shortcut">{option.shortcut}</span>
                      )}
                      {option.preview !== undefined && (
                        <span aria-hidden="true" data-slot="combobox-item-preview">
                          {option.preview}
                        </span>
                      )}
                    </>
                  )}
                </ComboboxItem>
              ))}
            </ComboboxList>
          </>
        )}
        {footer !== undefined && footer !== null && <div data-slot="combobox-footer">{footer}</div>}
      </ComboboxContent>
    </>
  );

  const shared = {
    items: rows.map((option) => ({
      value: option,
      label: option.label,
      disabled: option.disabled,
    })),
    filter: false as const,
    autoHighlight: true as const,
    status: loading ? ("loading" as const) : failed ? ("error" as const) : ("idle" as const),
    query,
    onQueryChange: (next: string, details: { reason: string }) => {
      setFollows(details.reason === "item-press");
      setQuery(next);
    },
    open,
    defaultOpen,
    onOpenChange: onOpenChange && ((next: boolean) => onOpenChange(next)),
    disabled,
    readOnly,
    required,
    name,
    itemToLabel: (option: Row) => option.label,
    itemToValue: (option: Row) => option.value,
    isItemEqualToValue: (left: Row, right: Row) => left.value === right.value,
  };
  return multiple ? (
    <Root<Row, true>
      {...shared}
      multiple
      value={chosen}
      onValueChange={(next: Row[]) => {
        change(next.map(take).slice(0, props.maxValues));
        setQuery("");
      }}
    >
      {inside}
    </Root>
  ) : (
    <Root<Row>
      {...shared}
      value={chosen[0] ?? null}
      onValueChange={(next: Row | null) => change(next ? [take(next)] : [])}
    >
      {inside}
    </Root>
  );
}
