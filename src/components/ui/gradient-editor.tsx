"use client";
import "./gradient-editor.css";
import * as React from "react";
import { AlignHorizontalSpaceBetween, ArrowLeftRight, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ColorPicker, type ColorPickerLabels } from "@/components/ui/color-picker";
import { NumberField } from "@/components/ui/number-field";
import { useGesture, type GestureProps } from "@/hooks/use-gesture";
import { colorAt, sortStops, type GradientStop, type GradientStops } from "@/lib/gradient";
import { clamp } from "@/lib/number";

const LABELS = {
  stop: "Color",
  position: "Position",
  add: "Add a color",
  remove: "Remove the color",
  distribute: "Space evenly",
  reverse: "Reverse",
};
export type GradientEditorLabels = typeof LABELS;

export type GradientEditorProps = GestureProps<GradientStops> &
  Omit<React.ComponentProps<"div">, "children" | "defaultValue" | "onChange"> & {
    label: string;
    /** The most stops there can be. */
    max?: number;
    alpha?: boolean;
    swatches?: readonly string[];
    disabled?: boolean;
    labels?: Partial<GradientEditorLabels>;
    colorLabels?: Partial<ColorPickerLabels>;
  };

const tidy = (at: number) => Number(clamp(at, 0, 1).toFixed(4));
const percent = (at: number) => `${Number((at * 100).toFixed(1))}%`;
/** The ends of the rail are half a stop inside the ramp, so the ones at 0 and 1 fit. */
const ramp = (stops: GradientStops) =>
  `linear-gradient(in oklab 90deg, ${sortStops(stops)
    .map(({ at, color }) => `${color} calc(8px + (100% - 16px) * ${at})`)
    .join(", ")})`;
const same = (left: GradientStops, right: GradientStops) =>
  left.length === right.length &&
  left.every((stop, i) => stop.at === right[i]?.at && stop.color === right[i]?.color);

/**
 * Two or more colors on a rail. A click on it adds one. A stop can go past the others. The arrows move it (Shift: ten
 * times more), Home and End take it to the ends and Delete removes it.
 */
export function GradientEditor({
  label,
  value,
  onValueChange,
  onValueCommit,
  max = 8,
  alpha,
  swatches,
  disabled,
  labels: given,
  colorLabels,
  className,
  ...props
}: GradientEditorProps) {
  const labels = { ...LABELS, ...given };
  const rail = React.useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = React.useState(0);
  // Each stop keeps its handle when the order changes.
  const [ids, setIds] = React.useState(() => value.map((_, i) => i));
  const fresh = Math.max(-1, ...ids) + 1;
  if (ids.length !== value.length) setIds(value.map((_, i) => ids[i] ?? fresh + i));

  const inOrder = (stops: GradientStops) =>
    stops
      .map((stop, i) => ({ stop, i }))
      .sort((left, right) => left.stop.at - right.stop.at || left.i - right.i);
  const settle = (stops: GradientStops, stopIds: number[], selected: number) => {
    const order = inOrder(stops);
    setIds(order.map(({ i }) => stopIds[i] ?? 0));
    setChosen(order.findIndex(({ i }) => i === selected));
    return order.map(({ stop }) => stop);
  };
  // While it moves, the stops stay where they are in the list.
  const gesture = useGesture<GradientStops>(
    {
      value,
      onValueChange: (stops) => onValueChange?.(inOrder(stops).map(({ stop }) => stop)),
      onValueCommit: (stops) => onValueCommit?.(settle(stops, ids, chosen)),
    },
    same,
  );
  const stops = gesture.value;
  const selected = Math.min(chosen, stops.length - 1);
  const current = stops[selected] ?? { at: 0, color: "#000000" };
  const grab = React.useRef<number | null>(null);
  const from = React.useRef(value);

  const move = (i: number, change: Partial<GradientStop>) => {
    const next = stops.map((stop, each) => (each === i ? { ...stop, ...change } : stop));
    if (!gesture.active) from.current = value;
    gesture.move(next);
    // The color put it back with its own Escape.
    if (same(next, from.current)) gesture.end();
  };
  /** One step that changes the list itself. */
  const replace = (next: GradientStops, nextIds: number[], select: number) => {
    const sorted = settle(next, nextIds, select);
    onValueChange?.(sorted);
    onValueCommit?.(sorted);
  };
  const add = (at: number) => {
    if (disabled || value.length >= max) return;
    const stop = { at: tidy(at), color: colorAt(value, at) };
    replace([...value, stop], [...ids, fresh], value.length);
  };
  /** In the widest gap next to the chosen one. */
  const addBeside = () => {
    const before = value[selected - 1]?.at ?? 0;
    const after = value[selected + 1]?.at ?? 1;
    const wide = current.at - before > after - current.at;
    add((current.at + (wide ? before : after)) / 2);
  };
  const remove = (i: number) => {
    if (disabled || value.length <= 2) return;
    const without = <Item,>(list: readonly Item[]) => list.filter((_, each) => each !== i);
    const next = Math.max(0, i - 1);
    const held = rail.current?.contains(document.activeElement);
    if (held) rail.current?.querySelectorAll("button")[i === 0 ? 1 : next]?.focus();
    replace(without(value), without(ids), next);
  };
  const under = (event: { clientX: number }) => {
    const box = rail.current?.getBoundingClientRect();
    return box ? (event.clientX - box.left) / box.width : 0;
  };
  const release = () => {
    if (grab.current === null) return;
    grab.current = null;
    gesture.end();
  };
  const press = (event: React.KeyboardEvent, i: number) => {
    const { at } = stops[i] ?? current;
    const step = event.shiftKey ? 0.1 : 0.01;
    const place = {
      ArrowLeft: at - step,
      ArrowDown: at - step,
      ArrowRight: at + step,
      ArrowUp: at + step,
      Home: 0,
      End: 1,
    }[event.key];
    if (place !== undefined) move(i, { at: tidy(place) });
    else if (event.key === "Delete" || event.key === "Backspace") remove(i);
    else if (event.key === "Escape" && gesture.active) {
      grab.current = null;
      gesture.cancel();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const action = (text: string, icon: React.ReactNode, act: () => void, off = false) => (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={text}
      title={text}
      disabled={disabled || off}
      onClick={act}
    >
      {icon}
    </Button>
  );

  return (
    <div
      {...props}
      data-slot="gradient-editor"
      data-moving={gesture.active || undefined}
      data-disabled={disabled || undefined}
      role="group"
      aria-label={label}
      className={className}
    >
      <div data-slot="gradient-editor-header">
        <span>{label}</span>
        {action(labels.add, <Plus aria-hidden="true" />, addBeside, value.length >= max)}
        {action(
          labels.remove,
          <Minus aria-hidden="true" />,
          () => remove(selected),
          value.length <= 2,
        )}
        {action(labels.distribute, <AlignHorizontalSpaceBetween aria-hidden="true" />, () =>
          replace(
            value.map((stop, i) => ({ ...stop, at: tidy(i / (value.length - 1)) })),
            ids,
            selected,
          ),
        )}
        {action(labels.reverse, <ArrowLeftRight aria-hidden="true" />, () =>
          replace(
            value.map((stop) => ({ ...stop, at: tidy(1 - stop.at) })).reverse(),
            [...ids].reverse(),
            value.length - 1 - selected,
          ),
        )}
      </div>
      <div
        data-slot="gradient-editor-rail"
        style={{ "--gradient": ramp(stops) } as React.CSSProperties}
      >
        <div data-slot="gradient-editor-ramp" onClick={(event) => add(under(event))} />
        <div ref={rail} data-slot="gradient-editor-stops">
          {stops.map((stop, i) => (
            <button
              key={ids[i] ?? `new-${i}`}
              type="button"
              role="slider"
              data-slot="gradient-editor-stop"
              data-selected={i === selected || undefined}
              aria-label={`${labels.stop} ${i + 1}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(stop.at * 100)}
              aria-valuetext={`${percent(stop.at)}, ${stop.color}`}
              disabled={disabled}
              style={{ "--at": stop.at, "--color": stop.color } as React.CSSProperties}
              onFocus={() => setChosen(i)}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                grab.current = under(event) - stop.at;
                setChosen(i);
              }}
              onPointerMove={(event) => {
                if (grab.current !== null) move(i, { at: tidy(under(event) - grab.current) });
              }}
              onPointerUp={release}
              onLostPointerCapture={release}
              onKeyDown={(event) => press(event, i)}
              onKeyUp={() => {
                if (grab.current === null) gesture.end();
              }}
              onBlur={gesture.end}
            />
          ))}
        </div>
      </div>
      <div data-slot="gradient-editor-fields">
        <ColorPicker
          label={`${labels.stop} ${selected + 1}`}
          value={current.color}
          alpha={alpha}
          swatches={swatches}
          labels={colorLabels}
          disabled={disabled}
          onValueChange={(color) => move(selected, { color })}
          onValueCommit={gesture.end}
        />
        <NumberField
          aria-label={labels.position}
          value={Number((current.at * 100).toFixed(1))}
          min={0}
          max={100}
          step={0.1}
          unit="%"
          disabled={disabled}
          onValueChange={(at) => move(selected, { at: tidy(at / 100) })}
          onValueCommit={gesture.end}
        />
      </div>
    </div>
  );
}
