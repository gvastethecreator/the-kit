"use client";
import "@/lib/material.css";
import "./command.css";
import * as React from "react";
import * as Primitive from "@ui-sdk/react/command";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import { useComposedRefs } from "@/lib/compose-refs";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";
export {
  CommandGroupLabel,
  CommandItemIcon,
  CommandItems,
  CommandItemText,
  CommandPage,
  createCommandController,
} from "@ui-sdk/react/command";

interface CommandContextValue {
  label?: string;
  travel: boolean;
  /** Keeps a row there whatever one looks for. */
  stay: (value: string) => () => void;
}
const CommandContext = React.createContext<CommandContextValue>({
  travel: false,
  stay: () => () => undefined,
});

export type CommandProps = React.ComponentProps<typeof Primitive.Command> & {
  /** `flat` is the look of the-kit. `instrument` is machined. */
  skin?: ControlSkin;
  /** One light that travels from row to row, or one of every row. Each skin has its own. */
  highlight?: "travel" | "fill";
  /** Names the search and the list. */
  label?: string;
  /** Ctrl+N and Ctrl+J go down, Ctrl+P and Ctrl+K go up. */
  vimBindings?: boolean;
  /** The pointer does not move the highlight. */
  disablePointerSelection?: boolean;
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
};
export function Command({
  skin: ownSkin,
  highlight,
  label,
  vimBindings = false,
  disablePointerSelection = false,
  animationEngine,
  motion,
  filter,
  onValueChange,
  onKeyDown,
  style,
  ref,
  ...props
}: CommandProps) {
  const chosen = useControlSkin(ownSkin);
  const skin = chosen === "instrument" ? chosen : undefined;
  const travel = (highlight ?? (skin ? "travel" : "fill")) === "travel";
  const { motionStyle } = useMotion(motion);
  const { root } = useEngineTransitions<HTMLDivElement>(
    animationEngine,
    ref as React.Ref<HTMLDivElement>,
  );
  // The rows that no search takes out.
  const [stays, setStays] = React.useState<readonly string[]>([]);
  const stay = React.useCallback((value: string) => {
    setStays((all) => [...all, value]);
    return () => setStays((all) => all.filter((_, at) => at !== all.indexOf(value)));
  }, []);
  const sift = React.useMemo<CommandProps["filter"]>(() => {
    if (!stays.length || filter === false) return filter;
    return (item, text) => {
      const found = typeof filter === "function" ? filter(item, text) : matches(item, text, filter);
      return found || (stays.includes(item.value) ? 0.001 : 0);
    };
  }, [filter, stays]);
  const context = React.useMemo(() => ({ label, travel, stay }), [label, travel, stay]);
  return (
    <CommandContext.Provider value={context}>
      <Primitive.Command
        {...props}
        {...root}
        filter={sift}
        onValueChange={(value, details) => {
          if (disablePointerSelection && details.reason === "item-hover") details.cancel();
          else onValueChange?.(value, details);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (!vimBindings || !event.ctrlKey || event.defaultPrevented) return;
          const key = { n: "ArrowDown", j: "ArrowDown", p: "ArrowUp", k: "ArrowUp" }[
            event.key.toLowerCase()
          ];
          const input = event.currentTarget.querySelector("[data-slot=command-input]");
          if (!key || !input) return;
          event.preventDefault();
          input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
        }}
        data-skin={skin}
        data-machined={skin ? "" : undefined}
        style={
          motion === undefined || typeof style === "function" ? style : { ...motionStyle, ...style }
        }
      />
    </CommandContext.Provider>
  );
}

export type CommandInputProps = React.ComponentProps<typeof Primitive.CommandInput> & {
  /** Before the text, in the place of the magnifier. `null` leaves it out. */
  icon?: React.ReactNode;
  /** After the text: a key, a count. */
  trailing?: React.ReactNode;
  wrapperClassName?: string;
};
export function CommandInput({ icon, trailing, wrapperClassName, ...props }: CommandInputProps) {
  const { label } = React.useContext(CommandContext);
  const input = (
    <Primitive.CommandInput
      {...props}
      aria-label={props["aria-label"] ?? (props["aria-labelledby"] ? undefined : label)}
    />
  );
  if (icon === undefined && trailing == null && !wrapperClassName) return input;
  return (
    <div
      data-slot="command-input-box"
      data-icon={icon === undefined ? undefined : icon === null ? "none" : "own"}
      className={wrapperClassName}
    >
      {icon == null ? null : (
        <span data-slot="command-input-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      {input}
      {trailing == null ? null : <span data-slot="command-input-trailing">{trailing}</span>}
    </div>
  );
}

export function CommandList({
  children,
  ref,
  ...props
}: React.ComponentProps<typeof Primitive.CommandList>) {
  const { label, travel } = React.useContext(CommandContext);
  const list = React.useRef<HTMLDivElement>(null);
  const light = React.useRef<HTMLSpanElement>(null);
  const composed = useComposedRefs(ref as React.Ref<HTMLDivElement>, list);

  React.useEffect(() => {
    const root = list.current;
    const mark = light.current;
    if (!travel || !root || !mark) return undefined;
    let last: number | undefined;
    // It goes with its row at once when the rows change their size, and travels when the row is another one.
    const place = (still: boolean) => {
      const item = root.querySelector<HTMLElement>("[data-slot=command-item][data-highlighted]");
      mark.toggleAttribute("data-on", Boolean(item));
      if (!item) {
        last = undefined;
        return;
      }
      const top = item.offsetTop;
      const moves = !still && last !== undefined && last !== top;
      if (moves || last === undefined || still) mark.toggleAttribute("data-travels", moves);
      last = top;
      mark.style.height = `${item.offsetHeight}px`;
      mark.style.translate = `0 ${top}px`;
    };
    let count = root.childElementCount;
    const sizes = new ResizeObserver(() => place(true));
    const rows = new MutationObserver(() => {
      // Another search leaves other rows, and a light that travels over them would say nothing.
      const same = count === root.childElementCount;
      count = root.childElementCount;
      place(!same && last === undefined);
    });
    place(true);
    sizes.observe(root);
    rows.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-highlighted"],
    });
    return () => {
      rows.disconnect();
      sizes.disconnect();
    };
  }, [travel]);

  const named = {
    ...props,
    ref: composed,
    "aria-label": props["aria-label"] ?? (props["aria-labelledby"] ? undefined : label),
  };
  if (!travel) return <Primitive.CommandList {...named}>{children}</Primitive.CommandList>;
  return (
    <Primitive.CommandList {...named} data-travel="">
      {(state) => (
        <>
          <span ref={light} data-slot="command-highlight" aria-hidden="true" />
          {typeof children === "function"
            ? children(state)
            : (children ?? <Primitive.CommandItems items={state.items} />)}
        </>
      )}
    </Primitive.CommandList>
  );
}

export type CommandItemProps = React.ComponentProps<typeof Primitive.CommandItem> & {
  /** `destructive`: it deletes or stops something. */
  variant?: "default" | "destructive";
  leading?: React.ReactNode;
  /** At the end of the row: a key, a count. */
  trailing?: React.ReactNode;
  /** A second line. */
  description?: React.ReactNode;
  /** It stays there when the search does not match it. */
  forceMount?: boolean;
};
export function CommandItem({
  variant,
  leading,
  trailing,
  description,
  forceMount = false,
  label,
  keywords,
  children,
  ...props
}: CommandItemProps) {
  const { stay } = React.useContext(CommandContext);
  const { value } = props;
  React.useLayoutEffect(
    () => (forceMount && value !== undefined ? stay(value) : undefined),
    [forceMount, stay, value],
  );
  const dressed = leading != null || trailing != null || description != null;
  const words = [...(keywords ?? []), ...(typeof description === "string" ? [description] : [])];
  return (
    <Primitive.CommandItem
      {...props}
      data-variant={variant === "destructive" ? variant : undefined}
      data-dressed={dressed ? "" : undefined}
      // What goes at its sides is not part of its name.
      label={label ?? (dressed && typeof children === "string" ? children : undefined)}
      keywords={words.length ? words : undefined}
    >
      {!dressed
        ? children
        : (state) => (
            <>
              {leading == null ? null : (
                <span data-slot="command-item-leading" aria-hidden="true">
                  {leading}
                </span>
              )}
              <span data-slot="command-item-body">
                <span>{typeof children === "function" ? children(state) : children}</span>
                {description == null ? null : (
                  <span data-slot="command-item-description">{description}</span>
                )}
              </span>
              {trailing == null ? null : <span data-slot="command-item-trailing">{trailing}</span>}
            </>
          )}
    </Primitive.CommandItem>
  );
}

export function CommandGroup({
  heading,
  forceMount = false,
  children,
  ...props
}: React.ComponentProps<typeof Primitive.CommandGroup> & {
  /** What names the group. */
  heading?: React.ReactNode;
  /** It stays there when none of its commands matches. */
  forceMount?: boolean;
}) {
  return (
    <Primitive.CommandGroup {...props} data-force-mount={forceMount ? "" : undefined}>
      {heading == null
        ? children
        : (state) => (
            <>
              <Primitive.CommandGroupLabel>{heading}</Primitive.CommandGroupLabel>
              {typeof children === "function" ? children(state) : children}
            </>
          )}
    </Primitive.CommandGroup>
  );
}

export function CommandSeparator({
  alwaysRender = false,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof Primitive.CommandSeparator> & {
  /** It stays there while somebody searches. */
  alwaysRender?: boolean;
  orientation?: "horizontal" | "vertical";
}) {
  return (
    <Primitive.CommandSeparator
      {...props}
      data-orientation={orientation}
      data-always={alwaysRender ? "" : undefined}
    />
  );
}
export function CommandShortcut(props: React.ComponentProps<typeof Primitive.CommandShortcut>) {
  // The keys keep their order in a page that reads from right to left.
  return <Primitive.CommandShortcut dir="ltr" {...props} />;
}
/** Shown while no command matches, unless `shown` says something else. */
export function CommandEmpty({
  shown,
  children,
  ...props
}: React.ComponentProps<typeof Primitive.CommandEmpty> & { shown?: boolean }) {
  return (
    <Primitive.CommandEmpty {...props}>
      {shown === undefined
        ? children
        : (state) => (!shown ? null : typeof children === "function" ? children(state) : children)}
    </Primitive.CommandEmpty>
  );
}
/** A line beside the list that a screen reader says: it loads, it failed, how many there are. */
export const CommandStatus = Primitive.CommandStatus;

/** What a named `filter` finds, for a list where some rows always stay. */
function matches(
  item: Parameters<typeof commandScore>[0],
  search: string,
  mode: "contains" | "startsWith" | "fuzzy" = "fuzzy",
) {
  if (mode === "fuzzy") return commandScore(item, search);
  const text = search.trim().toLowerCase();
  return [item.label ?? item.value, ...(item.keywords ?? [])].some((each) =>
    mode === "contains" ? each.toLowerCase().includes(text) : each.toLowerCase().startsWith(text),
  );
}
/** How well a word is in a text: at its start, at the start of a word, inside, or its letters in order. */
function wordScore(text: string, word: string) {
  if (text.startsWith(word)) return 1;
  if (text.includes(` ${word}`)) return 0.9;
  if (text.includes(word)) return 0.8;
  let from = 0;
  let first = -1;
  for (const letter of word) {
    const at = text.indexOf(letter, from);
    if (at === -1) return 0;
    if (first === -1) first = at;
    from = at + 1;
  }
  return 0.6 * (word.length / (from - first));
}
/** A `filter` that needs every word of the search, in any order: "deploy web" finds "Web: redeploy". */
export function commandScore(
  item: { value: string; label?: string; keywords?: string[] },
  search: string,
) {
  const clean = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();
  const words = clean(search).split(" ").filter(Boolean);
  if (!words.length) return 1;
  const text = clean([item.label ?? item.value, ...(item.keywords ?? [])].join(" "));
  let total = 0;
  for (const word of words) {
    const score = wordScore(text, word);
    if (!score) return 0;
    total += score;
  }
  return total / words.length;
}
