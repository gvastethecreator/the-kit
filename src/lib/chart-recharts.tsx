"use client";
import "./chart-recharts.css";
import * as React from "react";
import { createPortal } from "react-dom";
import * as Recharts from "recharts";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import {
  CrosshairPart,
  ChartMessage,
  ChartReadout,
  ChartSwatch,
  MARK_DASH,
  chartNumbers,
  chartSkin,
  chartState,
  seriesInk,
  seriesMark,
  type ChartSkin,
} from "@/lib/chart-parts";
import { useSurfaceSkin, type SurfaceSkin } from "@/lib/content-skin";
import { useComposedRefs } from "@/lib/compose-refs";
import { cn } from "@/lib/utils";

/** The names and the colors of the series, by their key. Every one is also `var(--color-<key>)`. */
export type ChartConfig = Record<
  string,
  { label?: React.ReactNode; icon?: React.ComponentType } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<"light" | "dark", string> }
  )
>;

interface ChartContextValue {
  config: ChartConfig;
  skin: ChartSkin;
  /** The line over an editorial chart, where its values go. */
  dock: HTMLDivElement | null;
  overlay: HTMLDivElement | null;
  said: React.RefObject<HTMLSpanElement | null>;
  /** The last thing that moved it was a key. */
  keyboard: React.RefObject<boolean>;
  numbers: Intl.NumberFormat;
  emptyValue: React.ReactNode;
}
const ChartContext = React.createContext<ChartContextValue | null>(null);
export function useChart() {
  const context = React.useContext(ChartContext);
  if (!context) throw new Error("A part of a chart goes inside ChartContainer.");
  return context;
}
/** The same mark when a legend or a tooltip puts the series in another order. */
function markOf(config: ChartConfig, key: string, index: number) {
  const position = Object.keys(config).indexOf(key);
  return seriesMark(position < 0 ? index : position);
}

// Any key can be the name of a variable.
const cssName = (value: string) =>
  value.replace(/[^a-zA-Z0-9_-]/gu, (char) => `\\${char.codePointAt(0)!.toString(16)} `);
/** Writes the color of every series for light and dark. */
export const ChartStyle = React.memo(function ChartStyle({
  id,
  config,
  skin = "flat",
}: {
  id: string;
  config: ChartConfig;
  skin?: ChartSkin;
}) {
  const entries = Object.entries(config);
  if (!entries.length) return null;
  const rule = (theme: "light" | "dark") =>
    `[data-chart="${cssName(id)}"] { ${entries
      .map(([key, item], index) => {
        const color = item.theme?.[theme] || item.color;
        const safe = color && !/[;{}<>\\]|\/\*/.test(color) ? color : seriesInk(skin, index);
        return `--color-${cssName(key)}: ${safe};`;
      })
      .join(" ")} }`;
  return (
    <style>{`${rule("light")}
@scope (.dark) to (.light) {
  ${rule("dark")}
}`}</style>
  );
});

/**
 * Recharts draws after the page has painted, in a box that already has its size: its first pass then does not hold what
 * a person touches, and it draws once and not twice.
 */
function usePlotAfterPaint() {
  const box = React.useRef<HTMLDivElement>(null);
  const dock = React.useRef<HTMLDivElement>(null);
  const overlay = React.useRef<HTMLDivElement>(null);
  const [plot, setPlot] = React.useState<{
    width: number;
    height: number;
    overlay: HTMLDivElement | null;
    dock: HTMLDivElement | null;
  }>();
  React.useEffect(() => {
    let task = 0;
    const frame = requestAnimationFrame(() => {
      task = window.setTimeout(() =>
        React.startTransition(() =>
          setPlot({
            width: box.current?.clientWidth ?? 0,
            height: box.current?.clientHeight ?? 0,
            overlay: overlay.current,
            dock: dock.current,
          }),
        ),
      );
    });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(task);
    };
  }, []);
  return { box, dock, overlay, plot };
}

export interface ChartContainerProps extends Omit<React.ComponentProps<"div">, "children"> {
  config: ChartConfig;
  children: React.ComponentProps<typeof Recharts.ResponsiveContainer>["children"];
  skin?: SurfaceSkin;
  variant?: "default" | "panel" | "well";
  /** With `auto` give it a height. */
  aspect?: "video" | "square" | "auto";
  /** What an editorial chart says over the drawing while nobody touches it. */
  summary?: React.ReactNode;
  /** `true` says it with its own words. */
  loading?: React.ReactNode;
  empty?: React.ReactNode;
  error?: React.ReactNode;
  emptyValue?: React.ReactNode;
  locale?: string;
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
}
/** The frame of a chart of Recharts, with the looks of Chart. */
export function ChartContainer({
  id,
  config,
  children,
  skin: ownSkin,
  variant = "default",
  aspect = "video",
  summary,
  loading,
  empty,
  error,
  emptyValue = "—",
  locale,
  animationEngine,
  motion,
  style,
  ref,
  onKeyDownCapture,
  onPointerMoveCapture,
  onPointerDownCapture,
  onBlurCapture,
  ...props
}: ChartContainerProps) {
  const ownId = React.useId();
  const chartId = `chart-${id || ownId.replace(/:/g, "")}`;
  const skin = chartSkin(useSurfaceSkin(ownSkin));
  const editorial = skin === "editorial";
  const { motionStyle } = useMotion(motion);
  const { box, dock, overlay, plot } = usePlotAfterPaint();
  const { root } = useEngineTransitions<HTMLDivElement>(
    animationEngine,
    useComposedRefs(ref),
    "[data-slot^=chart-crosshair]",
  );
  const said = React.useRef<HTMLSpanElement>(null);
  const keyboard = React.useRef(false);
  const numbers = React.useMemo(() => chartNumbers(locale), [locale]);
  const context = React.useMemo<ChartContextValue>(
    () => ({
      config,
      skin,
      dock: editorial ? (plot?.dock ?? null) : null,
      overlay: plot?.overlay ?? null,
      said,
      keyboard,
      numbers,
      emptyValue,
    }),
    [config, skin, editorial, plot, numbers, emptyValue],
  );
  const state = chartState(error, loading, empty);
  const quiet = () => {
    keyboard.current = false;
    if (said.current) said.current.textContent = "";
  };
  const label = props["aria-label"];
  const labelledBy = props["aria-labelledby"];
  const describedBy = props["aria-describedby"];
  const drawing = React.useMemo(
    () => preparePlot(children, config, editorial, label, labelledBy, describedBy),
    [children, config, editorial, label, labelledBy, describedBy],
  );
  return (
    <ChartContext.Provider value={context}>
      <div
        {...props}
        {...root}
        id={id}
        role={label || labelledBy ? "figure" : undefined}
        aria-busy={state === "loading" || undefined}
        data-slot="chart"
        data-chart={chartId}
        data-chart-frame=""
        data-recharts=""
        data-state={state}
        data-skin={skin}
        data-machined={skin === "instrument" ? "" : undefined}
        data-variant={variant}
        data-aspect={aspect}
        style={{ ...motionStyle, ...style }}
        onKeyDownCapture={(event) => {
          onKeyDownCapture?.(event);
          if (event.key.startsWith("Arrow") && event.target instanceof SVGSVGElement)
            keyboard.current = true;
        }}
        onPointerMoveCapture={(event) => {
          if (keyboard.current) quiet();
          onPointerMoveCapture?.(event);
        }}
        onPointerDownCapture={(event) => {
          quiet();
          onPointerDownCapture?.(event);
        }}
        onBlurCapture={(event) => {
          quiet();
          onBlurCapture?.(event);
        }}
      >
        <ChartStyle id={chartId} config={config} skin={skin} />
        <div hidden={!editorial || state !== "ready"} data-slot="chart-summary">
          <div ref={dock} data-slot="chart-dock" />
          {summary == null ? null : <div data-slot="chart-rest">{summary}</div>}
        </div>
        <div ref={box} data-slot="chart-surface">
          <span ref={said} role="status" aria-atomic="true" data-slot="chart-said" />
          {state !== "ready" ? (
            <ChartMessage state={state}>
              {state === "error" ? error : state === "loading" ? loading : empty}
            </ChartMessage>
          ) : plot ? (
            <PointProvider>
              <Recharts.ResponsiveContainer
                {...(plot.width > 0 && plot.height > 0
                  ? { initialDimension: { width: plot.width, height: plot.height } }
                  : {})}
              >
                {drawing}
              </Recharts.ResponsiveContainer>
            </PointProvider>
          ) : null}
          <div ref={overlay} data-slot="chart-overlay" aria-hidden="true" />
        </div>
      </div>
    </ChartContext.Provider>
  );
}

/** The one of Recharts without its own line nor its own movement. ChartCrosshair has both. */
export function ChartTooltip(props: React.ComponentProps<typeof Recharts.Tooltip>) {
  const chart = React.useContext(ChartContext);
  const content = props.content ?? <ChartTooltipContent />;
  const own =
    Object.is(content, ChartTooltipContent) ||
    (React.isValidElement(content) && content.type === ChartTooltipContent);
  return (
    <Recharts.Tooltip
      cursor={false}
      isAnimationActive={false}
      filterNull={!own || Boolean(props.payloadUniqBy)}
      {...props}
      content={content}
      portal={props.portal === undefined && own ? (chart?.dock ?? undefined) : props.portal}
    />
  );
}

// Recharts gives its own settings to what it draws, and they are not for a `div`.
const OWN = /^(aria-|data-|on[A-Z])/;
const PLAIN = ["id", "ref", "role", "title", "dir", "lang", "tabIndex", "hidden", "inert"];
function plainProps(props: object): React.ComponentProps<"div"> {
  if (!("content" in props) && !("accessibilityLayer" in props)) return props;
  return Object.fromEntries(
    Object.entries(props).filter(
      ([key]) => (OWN.test(key) && key !== "onBBoxUpdate") || PLAIN.includes(key),
    ),
  );
}
function configOf(config: ChartConfig, item: unknown, key: string) {
  if (typeof item !== "object" || item === null) return undefined;
  const own = item as Record<string, unknown>;
  const row = own.payload as Record<string, unknown> | undefined;
  const name =
    typeof own[key] === "string" ? own[key] : typeof row?.[key] === "string" ? row[key] : key;
  return config[name] ?? config[key];
}

export interface ChartTooltipItem {
  color?: string;
  dataKey?: string | number;
  name?: string;
  payload?: Record<string, unknown> & { fill?: string };
  type?: string;
  hide?: boolean;
  value?: number | string | null;
}
export interface ChartTooltipContentProps extends React.ComponentProps<"div"> {
  active?: boolean;
  payload?: ChartTooltipItem[];
  label?: React.ReactNode;
  labelClassName?: string;
  /** Draws the whole line of a series. */
  formatter?: (
    value: number | string,
    name: string,
    item: ChartTooltipItem,
    index: number,
    row: Record<string, unknown> | undefined,
  ) => React.ReactNode;
  labelFormatter?: (value: React.ReactNode, payload: ChartTooltipItem[]) => React.ReactNode;
  color?: string;
  hideLabel?: boolean;
  hideIndicator?: boolean;
  indicator?: "line" | "dot" | "dashed";
  nameKey?: string;
  labelKey?: string;
  emptyValue?: React.ReactNode;
  locale?: string;
  /** Draws only the value. */
  formatValue?: (value: number | string, item: ChartTooltipItem) => React.ReactNode;
  itemSorter?:
    | "dataKey"
    | "name"
    | "value"
    | ((item: ChartTooltipItem) => number | string | undefined);
  includeHidden?: boolean;
  portal?: HTMLElement | null;
}
export function ChartTooltipContent({
  active,
  payload,
  className,
  indicator = "dot",
  hideLabel = false,
  hideIndicator = false,
  label,
  labelFormatter,
  labelClassName,
  formatter,
  color,
  nameKey,
  labelKey,
  emptyValue,
  locale,
  formatValue,
  itemSorter,
  includeHidden = false,
  portal,
  style,
  ...props
}: ChartTooltipContentProps) {
  const chart = useChart();
  const { config, dock } = chart;
  const editorial = dock != null && portal === dock;
  const numbers = React.useMemo(
    () => (locale ? chartNumbers(locale) : chart.numbers),
    [locale, chart.numbers],
  );
  const shown = payload?.filter((item) => item.type !== "none" && (!item.hide || includeHidden));
  if (!active || !payload || !shown?.length) return null;

  const [first] = shown;
  const named =
    !labelKey && label != null
      ? typeof label === "string"
        ? (config[label]?.label ?? label)
        : label
      : configOf(config, first, `${labelKey ?? first?.dataKey ?? first?.name ?? "value"}`)?.label;
  const title = hideLabel ? null : labelFormatter ? labelFormatter(named, payload) : named;
  // The app gets the series in the order of Recharts, and it orders only what is seen.
  const rank = (item: ChartTooltipItem) => {
    const value = typeof itemSorter === "function" ? itemSorter(item) : item[itemSorter!];
    return typeof value === "number" && !Number.isFinite(value) ? null : value;
  };
  const ordered = itemSorter
    ? shown.toSorted((left, right) => {
        const a = rank(left);
        const b = rank(right);
        if (a == null || b == null) return Number(a == null) - Number(b == null);
        return a < b ? -1 : a > b ? 1 : 0;
      })
    : shown;
  const readings = ordered.map((item, index) => {
    const key = String(nameKey ?? (item.name || item.dataKey) ?? "value");
    const own =
      configOf(config, item, key) ?? (item.dataKey == null ? undefined : config[item.dataKey]);
    const { value } = item;
    const valid = value != null && (typeof value !== "number" || Number.isFinite(value));
    return {
      item,
      own,
      index,
      valid,
      key: `${item.dataKey ?? item.name}-${index}`,
      label: own?.label ?? (item.name || item.dataKey),
      color: color || item.payload?.fill || item.color,
      mark:
        chart.skin === "editorial" ? markOf(config, String(item.dataKey ?? key), index) : undefined,
      value: !valid
        ? emptyValue === undefined
          ? chart.emptyValue
          : emptyValue
        : formatValue
          ? formatValue(value, item)
          : typeof value === "number"
            ? numbers.format(value)
            : value,
    };
  });
  const shape = indicator === "line" ? "bar" : indicator;
  const common = {
    ...plainProps(props),
    className,
    style: editorial ? undefined : style,
  };
  if (!formatter && !readings.some((one) => one.own?.icon))
    return (
      <ChartReadout
        {...common}
        title={title == null ? null : <span className={labelClassName}>{title}</span>}
        readings={readings}
        shape={hideIndicator ? "none" : shape}
      />
    );
  return (
    <div data-slot="chart-tooltip" {...common}>
      {title == null ? null : (
        <strong data-slot="chart-tooltip-title" className={labelClassName}>
          {title}
        </strong>
      )}
      {readings.map((one) => (
        <span key={one.key} data-slot="chart-tooltip-row">
          {formatter && one.valid ? (
            formatter(
              one.item.value!,
              one.item.name ?? String(one.item.dataKey ?? ""),
              one.item,
              one.index,
              one.item.payload,
            )
          ) : (
            <>
              {one.own?.icon ? (
                <one.own.icon />
              ) : hideIndicator ? null : (
                <ChartSwatch color={one.color} mark={one.mark} shape={shape} />
              )}
              <span data-slot="chart-tooltip-name">{one.label}</span>
              <span data-slot="chart-tooltip-value">{one.value}</span>
            </>
          )}
        </span>
      ))}
    </div>
  );
}

export const ChartLegend = Recharts.Legend;
export function ChartLegendContent({
  className,
  hideIcon = false,
  payload,
  verticalAlign = "bottom",
  nameKey,
  ...props
}: React.ComponentProps<"div"> & {
  payload?: { color?: string; dataKey?: string | number; type?: string; value?: React.Key }[];
  verticalAlign?: "top" | "bottom" | "middle";
  hideIcon?: boolean;
  nameKey?: string;
}) {
  const { config, skin } = useChart();
  const shown = payload?.filter((item) => item.type !== "none");
  if (!shown?.length) return null;
  return (
    <div
      data-slot="chart-legend"
      {...plainProps(props)}
      data-side={verticalAlign}
      className={cn(className)}
    >
      {shown.map((item, index) => {
        const key = `${nameKey ?? item.dataKey ?? "value"}`;
        const own = configOf(config, item, key);
        return (
          <span key={`${item.dataKey ?? item.value}-${index}`}>
            {own?.icon && !hideIcon ? (
              <own.icon />
            ) : (
              <ChartSwatch
                color={item.color}
                mark={
                  skin === "editorial"
                    ? markOf(config, String(item.dataKey ?? key), index)
                    : undefined
                }
              />
            )}
            {own?.label ?? item.value ?? (item.dataKey == null ? null : String(item.dataKey))}
          </span>
        );
      })}
    </div>
  );
}

type Points = ReadonlyMap<string, { x: number; y: number }>;
const PointContext = React.createContext<Points>(new Map());
const ReportContext = React.createContext<React.Dispatch<React.SetStateAction<Points>> | null>(
  null,
);
/** Only the line that follows the hand draws again when the points change. */
function PointProvider({ children }: { children: React.ReactNode }) {
  const [points, report] = React.useState<Points>(() => new Map());
  return (
    <ReportContext.Provider value={report}>
      <PointContext.Provider value={points}>{children}</PointContext.Provider>
    </ReportContext.Provider>
  );
}

interface ActiveProps {
  series: string;
  cx?: number;
  cy?: number;
  payload?: Record<string, unknown>;
  show: boolean;
}
/** Recharts says here where the point is, with what is stacked under it and with its own axis. */
function ActivePoint({ series, cx, cy, payload, show, ...dot }: ActiveProps) {
  const report = React.useContext(ReportContext);
  const placed = Number.isFinite(cx) && Number.isFinite(cy);
  const valid = placed && Number.isFinite(payload?.[series]);
  React.useLayoutEffect(() => {
    if (!report || !valid || cx == null || cy == null) return undefined;
    report((old) => new Map(old).set(series, { x: cx, y: cy }));
    return () =>
      report((old) => {
        const next = new Map(old);
        next.delete(series);
        return next;
      });
  }, [series, cx, cy, valid, report]);
  return show && placed && (typeof payload?.[series] !== "number" || valid) ? (
    <Recharts.Dot {...dot} cx={cx} cy={cy} />
  ) : null;
}
function ActiveBar({
  series,
  ...bar
}: Recharts.RectangleProps & { series: string; payload?: Record<string, unknown> }) {
  const vertical = Recharts.useChartLayout() === "vertical";
  const { x = 0, y = 0, width = 0, height = 0, payload } = bar;
  return (
    <>
      <ActivePoint
        series={series}
        payload={payload}
        show={false}
        cx={vertical ? x + width : x + width / 2}
        cy={vertical ? y + height / 2 : y}
      />
      <Recharts.Rectangle {...bar} />
    </>
  );
}

type PlotProps = React.AriaAttributes & { children?: React.ReactNode };
interface SeriesProps {
  tick?: unknown;
  stroke?: unknown;
  dataKey?: unknown;
  strokeDasharray?: string | number;
  activeDot?: unknown;
  activeBar?: unknown;
  shape?: unknown;
  dots?: boolean;
  dataKeys?: string[];
}
function findCrosshair(parts: React.ReactNode): React.ReactElement<SeriesProps> | undefined {
  for (const part of React.Children.toArray(parts)) {
    if (!React.isValidElement<SeriesProps & PlotProps>(part)) continue;
    if (part.type === ChartCrosshair && part.props.dots !== false) return part;
    if (part.type === React.Fragment) {
      const inside = findCrosshair(part.props.children);
      if (inside) return inside;
    }
  }
  return undefined;
}
function EditorialBaseline() {
  const plot = Recharts.usePlotArea();
  const layout = Recharts.useChartLayout();
  if (!plot || (layout !== "horizontal" && layout !== "vertical")) return null;
  const y = plot.y + plot.height;
  return (
    <line
      data-slot="chart-baseline"
      aria-hidden="true"
      pointerEvents="none"
      x1={plot.x}
      x2={plot.x + plot.width}
      y1={y}
      y2={y}
    />
  );
}

// Recharts writes its own ink on every name of an axis, and it wins over a stylesheet.
const TICK = { fill: "var(--muted)" };
/** Gives the axes and the series what the look needs. What the app has set stays. */
function dress(
  children: React.ReactNode,
  config: ChartConfig,
  editorial: boolean,
  dots: boolean,
  dataKeys?: string[],
): React.ReactNode {
  let changed = editorial || dots;
  const parts = React.Children.map(children, (part) => {
    if (!React.isValidElement<SeriesProps & PlotProps>(part)) return part;
    if (part.type === React.Fragment) {
      const inside = dress(part.props.children, config, editorial, dots, dataKeys);
      if (inside === part.props.children) return part;
      changed = true;
      return React.cloneElement(part, { children: inside });
    }
    if (part.type === Recharts.XAxis || part.type === Recharts.YAxis) {
      const { tick, stroke } = part.props;
      if (stroke != null || (tick !== undefined && tick !== true)) return part;
      changed = true;
      return React.cloneElement(part, { tick: TICK });
    }
    const { dataKey, activeDot } = part.props;
    if (typeof dataKey !== "string" && typeof dataKey !== "number") return part;
    const series = String(dataKey);
    const tracked = dots && (dataKeys ? dataKeys.includes(series) : Object.hasOwn(config, series));
    if (part.type === Recharts.Bar) {
      const { shape, activeBar } = part.props;
      if (!tracked || shape != null || (activeBar != null && activeBar !== true)) return part;
      return React.cloneElement(part, { activeBar: <ActiveBar series={series} /> });
    }
    if (part.type !== Recharts.Area && part.type !== Recharts.Line) return part;
    const dash =
      editorial && part.props.strokeDasharray == null
        ? MARK_DASH[markOf(config, series, 0)]
        : undefined;
    const follow = tracked && (activeDot == null || typeof activeDot === "boolean");
    if (!follow && !dash) return part;
    return React.cloneElement(part, {
      ...(dash && { strokeDasharray: dash }),
      ...(follow && { activeDot: <ActivePoint series={series} show={activeDot !== false} /> }),
    });
  });
  return changed ? parts : children;
}
function preparePlot(
  children: ChartContainerProps["children"],
  config: ChartConfig,
  editorial: boolean,
  label?: string,
  labelledBy?: string,
  describedBy?: string,
) {
  if (!React.isValidElement<PlotProps>(children) || typeof children.type === "string")
    return children;
  const { props } = children;
  const crosshair = findCrosshair(props.children);
  const parts = dress(
    props.children,
    config,
    editorial,
    Boolean(crosshair),
    crosshair?.props.dataKeys,
  );
  if (!editorial && !crosshair && parts === props.children && !label && !labelledBy && !describedBy)
    return children;
  const named = props["aria-label"] || props["aria-labelledby"];
  return React.cloneElement(children, {
    "aria-label": named ? props["aria-label"] : label,
    "aria-labelledby": named ? props["aria-labelledby"] : labelledBy,
    "aria-describedby": props["aria-describedby"] ?? describedBy,
    children: editorial ? (
      <>
        {parts}
        <EditorialBaseline />
      </>
    ) : (
      parts
    ),
  });
}

/** A line and a dot on every series that follow the hand. It goes inside the chart, beside ChartTooltip. */
export function ChartCrosshair<Row = Record<string, unknown>>({
  dataKeys,
  dots = true,
  announce = true,
  onActiveChange,
}: {
  /** The series with a dot. All of them by default. */
  dataKeys?: string[];
  dots?: boolean;
  /** Says the values to a screen reader with every arrow key. */
  announce?: boolean;
  /** The row under the hand, or nothing: for values that the app shows somewhere else. */
  onActiveChange?: (row: Row | null) => void;
}) {
  const { config, overlay, keyboard, said, numbers, emptyValue, skin } = useChart();
  const places = React.useContext(PointContext);
  const vertical = Recharts.useChartLayout() === "vertical";
  const label = Recharts.useActiveTooltipLabel();
  const active = Recharts.useIsTooltipActive();
  const at = Recharts.useActiveTooltipCoordinate();
  const plot = Recharts.usePlotArea();
  const points = Recharts.useActiveTooltipDataPoints<Row>();
  const row = active && points?.length ? points[0]! : null;

  const told = React.useRef<Row | null>(null);
  React.useEffect(() => {
    if (told.current === row) return;
    told.current = row;
    onActiveChange?.(row);
  }, [row, onActiveChange]);

  const keys = React.useMemo(
    () => [...new Set(dataKeys ?? Object.keys(config))],
    [dataKeys, config],
  );
  React.useEffect(() => {
    if (!said.current || !announce || !keyboard.current) return;
    const values = row as Record<string, unknown> | null;
    const parts = values
      ? keys.map((key) => {
          const name = config[key]?.label;
          const value = values[key];
          const text =
            typeof value === "number" && Number.isFinite(value)
              ? numbers.format(value)
              : typeof value === "string"
                ? value
                : typeof emptyValue === "string"
                  ? emptyValue
                  : "—";
          return `${typeof name === "string" ? name : key} ${text}`;
        })
      : [];
    const message = values ? [label, ...parts].filter((part) => part != null).join(", ") : "";
    if (said.current.textContent !== message) said.current.textContent = message;
  }, [announce, said, keyboard, row, label, keys, config, numbers, emptyValue]);

  if (!overlay || !plot) return null;
  const place = vertical ? at?.y : at?.x;
  const visible = row != null && place != null && Number.isFinite(place);
  return createPortal(
    <>
      <CrosshairPart
        slot="chart-crosshair"
        visible={visible}
        x={vertical ? plot.x : (place ?? 0)}
        y={vertical ? (place ?? 0) : plot.y}
        style={
          vertical
            ? { width: plot.width, height: "var(--chart-crosshair-width, 1px)" }
            : { height: plot.height }
        }
      />
      {dots
        ? keys.map((key, index) => {
            const point = places.get(key);
            return (
              <CrosshairPart
                key={key}
                slot="chart-crosshair-dot"
                visible={
                  visible &&
                  point !== undefined &&
                  Number.isFinite((row as Record<string, unknown>)[key])
                }
                x={point?.x ?? 0}
                y={point?.y ?? 0}
                color={`var(--color-${cssName(key)})`}
                mark={skin === "editorial" ? markOf(config, key, index) : undefined}
              />
            );
          })
        : null}
    </>,
    overlay,
  );
}
