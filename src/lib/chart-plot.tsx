import "./chart-plot.css";
import * as React from "react";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import {
  CHART_LABELS,
  CrosshairPart,
  ChartKey,
  ChartMessage,
  ChartReadout,
  MARK_DASH,
  chartNumbers,
  chartState,
  seriesInk,
  seriesMark,
  type ChartSkin,
} from "@/lib/chart-parts";
import { useLatest } from "@/hooks/use-latest";

export interface ChartSeries {
  /** Where its value is in every row. */
  key: string;
  label?: string;
  color?: string;
  type?: "bar" | "line" | "area";
  /** The strokes of its line, as in SVG. */
  dash?: string;
}
export interface ChartRow {
  label: string;
  [key: string]: unknown;
}
export interface ChartPlotOptions {
  /** `video` keeps 16 by 9. With `auto` give it a height. */
  aspect?: "video" | "square" | "auto";
  /** Without a frame, on a raised one or in a sunken one. */
  variant?: "default" | "panel" | "well";
  /** One on top of the other. */
  stacked?: boolean;
  axes?: boolean | "x" | "y";
  grid?: boolean;
  /** The ends of the values. They come out of the data. */
  domain?: readonly [number, number];
  /** The names of the series. With more than one they are there. */
  legend?: boolean;
  tooltip?: boolean;
  /** A line that follows the hand. */
  crosshair?: boolean;
  /** A dot on every series, on that line. */
  dots?: boolean;
  /** The label over the drawing. Hidden, it still names it. */
  showLabel?: boolean;
  /** What an editorial chart says over the drawing while nobody touches it. */
  summary?: React.ReactNode;
  /** `true` says it with its own words. */
  loading?: React.ReactNode;
  error?: React.ReactNode;
  emptyValue?: string;
  locale?: string;
  /** Says the values to a screen reader with every arrow key. */
  announce?: boolean;
  onActiveChange?: (row: ChartRow | null) => void;
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
}
export type ChartPlotProps = ChartPlotOptions &
  Omit<React.ComponentProps<"figure">, "children"> & {
    data: readonly ChartRow[];
    series: readonly ChartSeries[];
    label: string;
    type: "bar" | "line" | "area";
    format?: (value: number) => string;
    empty?: React.ReactNode;
    skin: ChartSkin;
  };

/** Round numbers for an axis, at least from one end to the other. */
function ticksOf(from: number, to: number, count = 4) {
  const span = to - from || Math.abs(to) || 1;
  const power = 10 ** Math.floor(Math.log10(span / count));
  const rest = span / count / power;
  const step =
    power *
    (rest <= 1 ? 1 : rest <= 2 ? 2 : rest <= 2.5 ? 2.5 : rest <= 4 ? 4 : rest <= 5 ? 5 : 10);
  const first = Math.floor(from / step);
  const last = Math.max(first + 1, Math.ceil(to / step - 1e-9));
  return Array.from({ length: last - first + 1 }, (_, index) =>
    Number(((first + index) * step).toPrecision(12)),
  );
}

const useLayout = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/** A chart of many series, drawn at its own size. */
export function ChartPlot({
  data,
  series,
  label,
  type,
  format,
  empty = CHART_LABELS.empty,
  skin,
  aspect = "video",
  variant = "default",
  stacked = false,
  axes = true,
  grid = true,
  domain,
  legend = series.length > 1,
  tooltip = true,
  crosshair = true,
  dots = true,
  showLabel = true,
  summary,
  loading,
  error,
  emptyValue = "—",
  locale,
  announce = true,
  onActiveChange,
  animationEngine,
  motion,
  style,
  ref,
  ...props
}: ChartPlotProps) {
  const id = React.useId();
  const { motionStyle } = useMotion(motion);
  const { root } = useEngineTransitions<HTMLElement>(animationEngine, ref);
  const surface = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ width: 480, height: 270 });
  const [active, setActive] = React.useState<{ index: number; y?: number; spoken?: boolean }>();
  const editorial = skin === "editorial";
  const numbers = React.useMemo(() => chartNumbers(locale), [locale]);
  const say = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value)
      ? format
        ? format(value)
        : numbers.format(value)
      : typeof value === "string"
        ? value
        : emptyValue;
  const state = chartState(error, loading, data.length === 0);

  useLayout(() => {
    const element = surface.current;
    if (!element) return;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element;
      if (width && height)
        setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [state]);

  const lines = series.map((one, index) => {
    const mark = editorial ? seriesMark(index) : undefined;
    return {
      ...one,
      type: one.type ?? type,
      name: one.label ?? one.key,
      color: one.color ?? seriesInk(skin, index),
      mark,
      dash: one.dash ?? (mark && MARK_DASH[mark]),
    };
  });
  const bars = lines.filter((line) => line.type === "bar");
  const slots = stacked ? 1 : bars.length;

  // Where every value starts and ends. Stacked, one starts where the one under it ends.
  const spans = lines.map(() => [] as ({ from: number; to: number } | null)[]);
  for (const [row, item] of data.entries()) {
    let up = 0;
    let down = 0;
    for (const [at, line] of lines.entries()) {
      const value = item[line.key];
      if (typeof value !== "number" || !Number.isFinite(value)) {
        spans[at]![row] = null;
        continue;
      }
      const from = stacked ? (value < 0 ? down : up) : 0;
      spans[at]![row] = { from, to: from + value };
      if (value < 0) down += value;
      else up += value;
    }
  }
  const ends = spans.flat().flatMap((span) => (span ? [span.to] : []));
  const [low, high] = domain ?? [Math.min(0, ...ends), Math.max(0, ...ends)];
  const ticks = domain
    ? Array.from({ length: 5 }, (_, index) => low + ((high - low) * index) / 4)
    : ticksOf(low, high);
  const bottomValue = ticks[0]!;
  const topValue = ticks.at(-1)!;

  const showX = axes === true || axes === "x";
  const showY = axes === true || axes === "y";
  const left = showY ? 14 + 6.6 * Math.max(...ticks.map((tick) => say(tick).length)) : 4;
  const right = size.width - 6;
  const top = 8;
  const bottom = size.height - (showX ? 26 : 6);
  const width = Math.max(1, right - left);
  const band = width / Math.max(1, data.length);
  // Bars need half a place at each side. A line goes from edge to edge.
  const xOf = (index: number) =>
    bars.length || data.length === 1
      ? left + band * (index + 0.5)
      : left + (width * index) / (data.length - 1);
  const yOf = (value: number) =>
    bottom - ((bottom - top) * (value - bottomValue)) / (topValue - bottomValue || 1);
  const every = Math.max(
    1,
    Math.ceil(
      (data.length * (12 + 6.6 * Math.max(0, ...data.map((row) => row.label.length)))) / width,
    ),
  );

  const index = active && active.index < data.length ? active.index : undefined;
  const row = index === undefined ? null : data[index]!;
  const tell = useLatest(onActiveChange);
  const told = React.useRef<ChartRow | null>(null);
  React.useEffect(() => {
    if (told.current === row) return;
    told.current = row;
    tell.current?.(row);
  }, [row, tell]);

  const readings = lines.map((line) => ({
    key: line.key,
    label: line.name,
    value: say(row?.[line.key]),
    color: line.color,
    mark: line.mark,
  }));
  const pick = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const near =
      bars.length || data.length === 1
        ? Math.floor((x - left) / band)
        : Math.round(((x - left) / width) * (data.length - 1));
    setActive({
      index: Math.min(data.length - 1, Math.max(0, near)),
      y: event.clientY - box.top,
    });
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    const last = data.length - 1;
    const now = index ?? -1;
    const next = {
      ArrowRight: Math.min(last, now + 1),
      ArrowLeft: index === undefined ? last : Math.max(0, now - 1),
      Home: 0,
      End: last,
    }[event.key];
    if (event.key === "Escape" && active) {
      event.preventDefault();
      setActive(undefined);
    }
    if (next === undefined || last < 0) return;
    event.preventDefault();
    setActive({ index: next, spoken: true });
  };

  const readout = (floating: boolean) => (
    <ChartReadout
      title={row?.label}
      readings={readings}
      style={
        floating && index !== undefined
          ? {
              position: "absolute",
              top: 0,
              left: 0,
              translate: `${
                xOf(index) > (left + right) / 2 + 1
                  ? `calc(${xOf(index) - 12}px - 100%)`
                  : `${xOf(index) + 12}px`
              } clamp(0px, calc(${active?.y ?? top + 40}px - 50%), max(0px, calc(${bottom}px - 100%)))`,
            }
          : undefined
      }
    />
  );

  return (
    <figure
      {...props}
      {...root}
      aria-labelledby={`${id}-label`}
      aria-busy={state === "loading" || undefined}
      data-slot="chart"
      data-chart-frame=""
      data-plot=""
      data-state={state}
      data-skin={skin}
      data-machined={skin === "instrument" ? "" : undefined}
      data-variant={variant}
      data-aspect={aspect}
      style={{ ...motionStyle, ...style }}
    >
      <figcaption id={`${id}-label`} hidden={!showLabel}>
        {label}
      </figcaption>
      {editorial && state === "ready" && (summary != null || tooltip) ? (
        <div data-slot="chart-summary">
          <div data-slot="chart-rest" data-hidden={(row && tooltip) || undefined}>
            {summary ?? label}
          </div>
          {row && tooltip ? readout(false) : null}
        </div>
      ) : null}
      {state === "ready" ? (
        <div
          ref={surface}
          role="group"
          tabIndex={0}
          aria-labelledby={`${id}-label`}
          data-slot="chart-surface"
          onPointerDown={pick}
          onPointerMove={(event) => {
            if (event.pointerType !== "touch" || event.buttons) pick(event);
          }}
          onPointerLeave={(event) => {
            // A finger that leaves lets the values stay to be read.
            if (event.pointerType !== "touch") setActive(undefined);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setActive(undefined)}
        >
          <svg
            viewBox={`0 0 ${size.width} ${size.height}`}
            aria-hidden="true"
            data-slot="chart-drawing"
          >
            {ticks.map((tick) => (
              <g key={tick}>
                {grid ? <path data-part="grid" d={`M${left} ${yOf(tick)}H${right}`} /> : null}
                {showY ? (
                  <text data-part="tick" x={left - 8} y={yOf(tick)} dy="0.32em" textAnchor="end">
                    {say(tick)}
                  </text>
                ) : null}
              </g>
            ))}
            {showX
              ? data.map((item, at) =>
                  at % every ? null : (
                    <text
                      key={at}
                      data-part="tick"
                      x={xOf(at)}
                      y={size.height - 6}
                      textAnchor={
                        bars.length || (at > 0 && at < data.length - 1)
                          ? "middle"
                          : at
                            ? "end"
                            : "start"
                      }
                    >
                      {item.label}
                    </text>
                  ),
                )
              : null}
            {lines.map((line, at) => {
              const found = spans[at]!;
              if (line.type === "bar") {
                const slot = stacked ? 0 : bars.indexOf(line);
                const each = Math.min(64, (band * 0.72) / slots);
                return (
                  <g key={line.key} data-series={line.key} style={{ color: line.color }}>
                    {found.map((span, place) => {
                      if (!span) return null;
                      const high = Math.min(yOf(span.from), yOf(span.to));
                      return (
                        <rect
                          key={place}
                          data-part="bar"
                          data-mark={line.mark}
                          data-under={span.to < span.from || undefined}
                          data-dim={(index !== undefined && index !== place) || undefined}
                          style={{ "--i": place } as React.CSSProperties}
                          x={xOf(place) + each * (slot - slots / 2) + (slots > 1 ? 1 : 0)}
                          y={high}
                          width={Math.max(1, each - (slots > 1 ? 2 : 0))}
                          height={Math.max(1, Math.abs(yOf(span.to) - yOf(span.from)))}
                          rx={Math.min(each / 6, editorial ? 0 : skin === "flat" ? 5 : 3)}
                        />
                      );
                    })}
                  </g>
                );
              }
              // A value that is not there leaves a gap.
              let pen = "";
              let trace = "";
              let area = "";
              let run: number[] = [];
              const close = () => {
                if (run.length > 1) {
                  const under = [...run]
                    .reverse()
                    .map((place) => `L${xOf(place)} ${yOf(found[place]!.from)}`)
                    .join("");
                  area += `${run.map((place, step) => `${step ? "L" : "M"}${xOf(place)} ${yOf(found[place]!.to)}`).join("")}${under}Z`;
                }
                run = [];
                pen = "";
              };
              found.forEach((span, place) => {
                if (!span) return close();
                trace += `${pen || "M"}${xOf(place)} ${yOf(span.to)}`;
                pen = "L";
                run.push(place);
              });
              close();
              return (
                <g key={line.key} data-series={line.key} style={{ color: line.color }}>
                  {line.type === "area" ? <path data-part="fill" d={area} /> : null}
                  <path data-part="trace" d={trace} strokeDasharray={line.dash} />
                  {found.map((span, place) =>
                    span && !found[place - 1] && !found[place + 1] ? (
                      <circle
                        key={place}
                        data-part="alone"
                        cx={xOf(place)}
                        cy={yOf(span.to)}
                        r={3}
                      />
                    ) : null,
                  )}
                </g>
              );
            })}
            {bottomValue <= 0 && topValue >= 0 ? (
              <path data-slot="chart-baseline" d={`M${left} ${yOf(0)}H${right}`} />
            ) : null}
          </svg>
          <div data-slot="chart-overlay" aria-hidden="true">
            {crosshair ? (
              <CrosshairPart
                slot="chart-crosshair"
                visible={index !== undefined && !(bars.length === lines.length && skin === "flat")}
                x={index === undefined ? 0 : Math.round(xOf(index))}
                y={top}
                style={{ height: bottom - top }}
              />
            ) : null}
            {crosshair && dots
              ? lines.map((line, at) => {
                  const span = index === undefined ? null : spans[at]![index];
                  return line.type === "bar" ? null : (
                    <CrosshairPart
                      key={line.key}
                      slot="chart-crosshair-dot"
                      visible={Boolean(span)}
                      x={index === undefined ? 0 : xOf(index)}
                      y={span ? yOf(span.to) : 0}
                      color={line.color}
                      mark={line.mark}
                    />
                  );
                })
              : null}
            {row && tooltip && !editorial ? readout(true) : null}
          </div>
          <span role="status" data-slot="chart-said">
            {announce && row && active?.spoken
              ? [row.label, ...readings.map((one) => `${one.label} ${one.value}`)].join(", ")
              : ""}
          </span>
          <table data-slot="chart-said">
            <thead>
              <tr>
                <td />
                {lines.map((line) => (
                  <th key={line.key} scope="col">
                    {line.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((item, at) => (
                <tr key={at}>
                  <th scope="row">{item.label}</th>
                  {lines.map((line) => (
                    <td key={line.key}>{say(item[line.key])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div data-slot="chart-surface">
          <ChartMessage state={state}>
            {state === "error" ? error : state === "loading" ? loading : empty}
          </ChartMessage>
        </div>
      )}
      {legend && state === "ready" ? (
        <ChartKey
          items={lines.map(({ key, name, color, mark }) => ({ key, label: name, color, mark }))}
        />
      ) : null}
    </figure>
  );
}
