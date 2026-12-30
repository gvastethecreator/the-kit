"use client";
import "./canvas-viewport.css";
import * as React from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import { useLatest } from "@/hooks/use-latest";
import { useWheel } from "@/hooks/use-wheel";
import { clamp } from "@/lib/number";

/** `x` and `y` are where the corner of the content is, in pixels of the viewport. */
export interface CanvasView {
  zoom: number;
  x: number;
  y: number;
}
export interface CanvasViewportHandle {
  /** The whole content, also when the size changes, until someone moves it. */
  fit: () => void;
  /** Around the middle, or around a place of the window. */
  zoomTo: (zoom: number, clientX?: number, clientY?: number) => void;
  /** From a place of the window to one of the content. */
  toContent: (clientX: number, clientY: number) => { x: number; y: number };
}
export const VIEWPORT_LABELS = {
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  fit: "Fit",
  actual: "Actual size",
};
export type CanvasViewportProps = Omit<React.ComponentProps<"div">, "ref"> & {
  ref?: React.Ref<CanvasViewportHandle>;
  /** The size of the content, in its own pixels. */
  contentWidth: number;
  contentHeight: number;
  label: string;
  labels?: Partial<typeof VIEWPORT_LABELS>;
  minZoom?: number;
  maxZoom?: number;
  /** Room around the content when it fits. */
  padding?: number;
  /** A plain drag moves it. Without it, that drag is for the content, and Space or the middle button move it. */
  panOnDrag?: boolean;
  /** Hard pixels from 200% on. */
  pixelated?: boolean;
  controls?: boolean;
  onViewChange?: (view: CanvasView) => void;
};

const STEP = 1.25;
const NUDGE = 48;
/** How much of the content always stays in view. */
const KEEP = 40;

/** A place to look at something closely: pan, zoom and fit, for an image, a canvas or any other content. */
export function CanvasViewport({
  ref,
  contentWidth,
  contentHeight,
  label,
  labels,
  minZoom = 0.05,
  maxZoom = 32,
  padding = 24,
  panOnDrag = false,
  pixelated = false,
  controls = true,
  onViewChange,
  children,
  className,
  ...props
}: CanvasViewportProps) {
  const text = { ...VIEWPORT_LABELS, ...labels };
  const box = React.useRef<HTMLDivElement>(null);
  const [view, setView] = React.useState<CanvasView | null>(null);
  const [glide, setGlide] = React.useState(false);
  const [grab, setGrab] = React.useState<"ready" | "moving" | null>(null);
  const now = React.useRef<CanvasView>({ zoom: 1, x: 0, y: 0 });
  const fitted = React.useRef(true);
  const space = React.useRef(false);
  const fingers = React.useRef(new Map<number, { x: number; y: number }>());
  const latest = useLatest({
    contentWidth,
    contentHeight,
    minZoom,
    maxZoom,
    padding,
    onViewChange,
  });

  const [act] = React.useState(() => {
    const show = (next: CanvasView, smooth: boolean) => {
      const { contentWidth: w, contentHeight: h, onViewChange: tell } = latest.current;
      const { clientWidth, clientHeight } = box.current!;
      const hold = (at: number, size: number, room: number) =>
        clamp(at, Math.min(KEEP, room / 2) - size, room - Math.min(KEEP, room / 2));
      now.current = {
        zoom: next.zoom,
        x: hold(next.x, w * next.zoom, clientWidth),
        y: hold(next.y, h * next.zoom, clientHeight),
      };
      setGlide(smooth);
      setView(now.current);
      tell?.(now.current);
    };
    const fit = (smooth = true) => {
      const node = box.current;
      const {
        contentWidth: w,
        contentHeight: h,
        padding: pad,
        minZoom: least,
        maxZoom: most,
      } = latest.current;
      if (!node?.clientWidth || !w || !h) return;
      const { clientWidth, clientHeight } = node;
      const zoom = clamp(
        Math.min(Math.max(1, clientWidth - pad * 2) / w, Math.max(1, clientHeight - pad * 2) / h),
        least,
        most,
      );
      fitted.current = true;
      show({ zoom, x: (clientWidth - w * zoom) / 2, y: (clientHeight - h * zoom) / 2 }, smooth);
    };
    const pan = (x: number, y: number, smooth = false) => {
      fitted.current = false;
      show({ zoom: now.current.zoom, x: now.current.x + x, y: now.current.y + y }, smooth);
    };
    const zoomTo = (wanted: number, clientX?: number, clientY?: number, smooth = true) => {
      const rect = box.current!.getBoundingClientRect();
      const x = clientX === undefined ? rect.width / 2 : clientX - rect.left;
      const y = clientY === undefined ? rect.height / 2 : clientY - rect.top;
      const { minZoom: least, maxZoom: most } = latest.current;
      const zoom = clamp(wanted, least, most);
      const by = zoom / now.current.zoom;
      fitted.current = false;
      show({ zoom, x: x - (x - now.current.x) * by, y: y - (y - now.current.y) * by }, smooth);
    };
    const toContent = (clientX: number, clientY: number) => {
      const rect = box.current!.getBoundingClientRect();
      const { zoom, x, y } = now.current;
      return { x: (clientX - rect.left - x) / zoom, y: (clientY - rect.top - y) / zoom };
    };
    return { fit, pan, zoomTo, toContent };
  });
  React.useImperativeHandle(
    ref,
    () => ({ fit: () => act.fit(), zoomTo: act.zoomTo, toContent: act.toContent }),
    [act],
  );

  // A new size, of the box or of the content, fits again unless someone moved it.
  React.useLayoutEffect(() => {
    const observer = new ResizeObserver(() => {
      if (fitted.current) act.fit(false);
      else act.pan(0, 0);
    });
    observer.observe(box.current!);
    if (fitted.current) act.fit(false);
    return () => observer.disconnect();
  }, [act, contentWidth, contentHeight]);

  const wheel = useWheel((turn) => {
    if (turn.zoom === null) act.pan(-turn.x, -turn.y);
    else act.zoomTo(now.current.zoom * turn.zoom, turn.clientX, turn.clientY, false);
  });

  const press = (event: React.KeyboardEvent) => {
    if (event.target !== event.currentTarget || event.ctrlKey || event.metaKey || event.altKey)
      return;
    const far = event.shiftKey ? 4 : 1;
    const move: Record<string, () => void> = {
      ArrowLeft: () => act.pan(NUDGE * far, 0, true),
      ArrowRight: () => act.pan(-NUDGE * far, 0, true),
      ArrowUp: () => act.pan(0, NUDGE * far, true),
      ArrowDown: () => act.pan(0, -NUDGE * far, true),
      "+": () => act.zoomTo(now.current.zoom * STEP),
      "=": () => act.zoomTo(now.current.zoom * STEP),
      "-": () => act.zoomTo(now.current.zoom / STEP),
      "0": () => act.fit(),
      "1": () => act.zoomTo(1),
      " ": () => {
        space.current = true;
        if (!grab) setGrab("ready");
      },
    };
    const go = move[event.key];
    if (!go) return;
    event.preventDefault();
    event.stopPropagation();
    go();
  };
  const letGo = (event: React.PointerEvent) => {
    fingers.current.delete(event.pointerId);
    if (!fingers.current.size) setGrab(space.current ? "ready" : null);
  };

  const zoom = view?.zoom ?? 1;
  return (
    <div {...props} data-slot="canvas-viewport" className={className}>
      <div
        ref={(node) => {
          box.current = node;
          return wheel(node);
        }}
        data-slot="canvas-viewport-view"
        data-grab={grab ?? (panOnDrag ? "ready" : undefined)}
        role="group"
        aria-label={label}
        tabIndex={0}
        onKeyDown={press}
        onKeyUp={(event) => {
          if (event.key !== " ") return;
          space.current = false;
          if (!fingers.current.size) setGrab(null);
        }}
        onBlur={() => {
          space.current = false;
          if (!fingers.current.size) setGrab(null);
        }}
        onPointerDownCapture={(event) => {
          const touch = event.pointerType === "touch";
          const mine = panOnDrag || space.current || event.button === 1;
          if (touch) fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          // A second finger moves and zooms, whatever the first one was doing.
          if (!mine && !(touch && fingers.current.size > 1)) return;
          if (event.button > 1) return;
          event.preventDefault();
          event.stopPropagation();
          // Its outline is for the keyboard.
          const focus = { preventScroll: true, focusVisible: false };
          event.currentTarget.focus(focus);
          for (const id of new Set([...fingers.current.keys(), event.pointerId]))
            event.currentTarget.setPointerCapture(id);
          fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          setGrab("moving");
        }}
        onPointerMoveCapture={(event) => {
          const was = fingers.current.get(event.pointerId);
          if (!was) return;
          const at = { x: event.clientX, y: event.clientY };
          if (grab !== "moving") {
            fingers.current.set(event.pointerId, at);
            return;
          }
          event.stopPropagation();
          const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
          fingers.current.set(event.pointerId, at);
          if (!other) return act.pan(at.x - was.x, at.y - was.y);
          const apart = (from: typeof at) => Math.hypot(from.x - other.x, from.y - other.y) || 1;
          act.pan((at.x - was.x) / 2, (at.y - was.y) / 2);
          act.zoomTo(
            (now.current.zoom * apart(at)) / apart(was),
            (at.x + other.x) / 2,
            (at.y + other.y) / 2,
            false,
          );
        }}
        onPointerUpCapture={letGo}
        onPointerCancelCapture={letGo}
      >
        <div
          data-slot="canvas-viewport-content"
          data-glide={glide || undefined}
          data-pixelated={(pixelated && zoom >= 2) || undefined}
          style={{
            width: contentWidth,
            height: contentHeight,
            transform: view ? `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` : undefined,
            visibility: view ? undefined : "hidden",
          }}
        >
          {children}
        </div>
      </div>
      {controls && (
        <div data-slot="canvas-viewport-controls">
          <button
            type="button"
            aria-label={text.zoomOut}
            title={text.zoomOut}
            disabled={zoom <= minZoom}
            onClick={() => act.zoomTo(now.current.zoom / STEP)}
          >
            <Minus aria-hidden="true" />
          </button>
          <button
            type="button"
            data-zoom=""
            aria-label={`${text.actual}, ${Math.round(zoom * 100)}%`}
            title={text.actual}
            onClick={() => act.zoomTo(1)}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label={text.zoomIn}
            title={text.zoomIn}
            disabled={zoom >= maxZoom}
            onClick={() => act.zoomTo(now.current.zoom * STEP)}
          >
            <Plus aria-hidden="true" />
          </button>
          <button type="button" aria-label={text.fit} title={text.fit} onClick={() => act.fit()}>
            <Maximize aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
