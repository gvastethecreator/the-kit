"use client";
import "./material.css";
import "./key.css";
import * as React from "react";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";

/** How a key is drawn. `edge` and `ring` have a light of their own, see `light`. */
export type KeyStyle =
  | "sculpted"
  | "flat"
  | "backlit"
  | "latch"
  | "touch"
  | "membrane"
  | "edge"
  | "ring";
/** A switch or a button of a real device, in place of a drawn key. */
export type KeyAppearance = "default" | "tact" | "arcade" | "rubber" | "keycap";
export type KeySurface =
  | "theme"
  | "solid"
  | "machined"
  | "glass"
  | "gradient"
  | "skeuomorph"
  | "flat";
export type KeyTravel = "none" | "short" | "deep";
export type KeyPressStyle = "darken" | "travel";
export type KeyLight = "edge" | "legend" | "both" | "bar" | "dot";
export type KeyLens = "tinted" | "matte";
export type KeyCapMaterial = "rubber" | "metal";
export type KeyTone = "signal" | "success" | "warning" | "destructive" | "info";
export type KeyGlow = "theme" | "none" | "subtle" | "ambient" | "hover" | "press" | "always";
export type KeyGlowColor = "auto" | "primary" | KeyTone;
export type KeyLabelWeight = "normal" | "medium" | "semibold";
export type KeyRadius = "sm" | "md" | "lg" | "full";
export type KeyFeedback = "none" | "ripple" | "sheen" | "depth" | "glow";
export type KeyLed = {
  state: "off" | "on" | "blink" | "pulse";
  tone?: KeyTone;
  position?: "top" | "inside" | "left";
  /** Times a second, for `blink` and `pulse`. */
  rate?: number;
};

/** What Button, Toggle and their groups share. Any of the drawing ones turns a plain control into a key. */
export type KeyOptions = {
  /** `flat` is the look of the-kit. `instrument`, `hardware`, `neon` and `minimal` draw a key. */
  skin?: ControlSkin;
  appearance?: KeyAppearance;
  keyStyle?: KeyStyle;
  surface?: KeySurface;
  /** How far it goes down. */
  travel?: KeyTravel;
  /** What a flat key does when it is pressed. */
  pressStyle?: KeyPressStyle;
  /** From 0 to 2, how dark it gets while it is pressed. */
  pressDarken?: number;
  /** From 0 to 2, the light on its upper edge. */
  highlight?: number;
  /** Where an `edge` or a `ring` key lights up. */
  light?: KeyLight;
  /** From 0 to 2. */
  lightStrength?: number;
  lens?: KeyLens;
  /** The color of the light. `color` takes any other. */
  tone?: KeyTone;
  color?: string;
  /** From 0 to 1, what is left of the light while it is off. */
  idleLight?: number;
  /** A second legend. The first one is lit while the key is off, and this one while it is on. */
  legend2?: React.ReactNode;
  /** The cap inside a `ring` key. */
  capMaterial?: KeyCapMaterial;
  glow?: KeyGlow;
  glowColor?: KeyGlowColor;
  /** From 0 to 1. */
  glowIntensity?: number;
  labelWeight?: KeyLabelWeight;
  radius?: KeyRadius;
  led?: KeyLed;
  ledSize?: "sm" | "md" | "lg";
  /** Pixels from the corner. */
  ledInset?: number;
};

const KEY_OPTIONS = [
  "skin",
  "appearance",
  "keyStyle",
  "surface",
  "travel",
  "pressStyle",
  "pressDarken",
  "highlight",
  "light",
  "lightStrength",
  "lens",
  "tone",
  "color",
  "idleLight",
  "legend2",
  "capMaterial",
  "glow",
  "glowColor",
  "glowIntensity",
  "labelWeight",
  "radius",
  "led",
  "ledSize",
  "ledInset",
] as const satisfies readonly (keyof KeyOptions)[];
/** Takes the options of a key out of the ones of the element. */
export function takeKey<Props extends KeyOptions>(props: Props) {
  const rest: Record<string, unknown> = { ...props };
  const key: Record<string, unknown> = {};
  for (const name of KEY_OPTIONS) {
    if (props[name] !== undefined) key[name] = props[name];
    delete rest[name];
  }
  return [key as KeyOptions, rest as Omit<Props, keyof KeyOptions>] as const;
}

const LEDS = { sm: 10, md: 14, lg: 20 };
const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const upTo = (high: number, value: number | undefined) =>
  value === undefined ? undefined : between(value, 0, high);
const tint = (tone: KeyGlowColor) => `var(--${tone === "primary" ? "accent" : tone})`;

export type KeyProps = {
  attributes: Record<string, string | undefined>;
  style: React.CSSProperties;
  /** One piece that is its own body, instead of a face over a wall. */
  cap: boolean;
  wall: boolean;
  legend: "none" | "follow" | "swap";
};

/** The attributes and the variables of a key, or nothing when the control keeps the look of the-kit. */
export function useKey(
  options: KeyOptions & {
    variant: string;
    /** Always on, such as a cue that is set. */
    lit?: boolean;
    asChild?: boolean;
  },
): KeyProps | null {
  const skin = useControlSkin(options.skin);
  const { variant, appearance = "default", surface = "theme", glow = "theme" } = options;
  const cap = appearance !== "default";
  if (
    skin === "flat" &&
    !cap &&
    !options.keyStyle &&
    surface === "theme" &&
    glow === "theme" &&
    options.travel === undefined
  )
    return null;

  const plain = skin === "flat" || skin === "minimal";
  const keyStyle = options.keyStyle ?? (plain && !cap ? "flat" : undefined);
  const lamp = !cap && (keyStyle === "edge" || keyStyle === "ring");
  const filled = variant === "default" || variant === "secondary" || variant === "destructive";
  const vars: Record<string, string | number | undefined> = {
    "--key-highlight": upTo(2, options.highlight),
    "--key-press-darken": upTo(2, options.pressDarken),
    "--key-light": upTo(2, options.lightStrength),
    "--lit-idle": upTo(1, options.idleLight),
    "--lit-tone": options.color ?? (options.tone && tint(options.tone)),
    "--button-glow-strength": upTo(1, options.glowIntensity),
    "--button-glow-color":
      options.glowColor && options.glowColor !== "auto" ? tint(options.glowColor) : undefined,
    "--key-led-size": options.ledSize && `${LEDS[options.ledSize]}px`,
    "--key-led-inset":
      options.ledInset === undefined ? undefined : `${between(options.ledInset, 0, 16)}px`,
  };
  return {
    cap,
    wall: !cap && !options.asChild && filled && surface !== "flat",
    legend:
      !lamp || options.asChild
        ? "none"
        : options.legend2 != null
          ? "swap"
          : options.light === "legend" || options.light === "both" || options.light === "bar"
            ? "follow"
            : "none",
    attributes: {
      [cap ? "data-cap" : "data-key"]: cap ? appearance : "",
      "data-machined": "",
      "data-skin": skin,
      "data-filled": filled ? "" : undefined,
      "data-key-style": keyStyle,
      "data-lamp": lamp ? "" : undefined,
      "data-lit": lamp && options.lit ? "" : undefined,
      "data-light": options.light,
      "data-lens": options.lens ?? (plain ? "matte" : undefined),
      "data-cap-material": options.capMaterial,
      "data-surface": surface === "theme" ? undefined : surface,
      "data-travel": options.travel,
      "data-press-style": options.pressStyle,
      "data-label-weight": options.labelWeight,
      "data-glow": glow === "theme" ? undefined : glow,
    },
    style: vars as React.CSSProperties,
  };
}

/** What is under the label of a key: its wall, its face and its light. */
export function KeyLayers({
  wall,
  led,
  children,
}: {
  wall: boolean;
  led?: KeyLed;
  children?: React.ReactNode;
}) {
  return (
    <>
      {wall && <span aria-hidden="true" data-slot="key-wall" />}
      <span aria-hidden="true" data-slot="key-face">
        <KeyWash led={led} />
        <span data-slot="key-hover-lip" />
        <span data-slot="key-darken" />
        {children}
      </span>
      <span aria-hidden="true" data-slot="key-light" />
    </>
  );
}

/** The printed legend and a lit copy over it. Only the printed one is read out. */
export function KeyLegends({
  mode,
  legend2,
  children,
}: {
  mode: KeyProps["legend"];
  legend2?: React.ReactNode;
  children?: React.ReactNode;
}) {
  if (mode === "none") return children;
  const swap = mode === "swap" || undefined;
  const legends = (
    <>
      <span data-slot="key-legend">{children}</span>
      {swap && <span data-slot="key-legend-2">{legend2}</span>}
    </>
  );
  return (
    <span data-slot="key-legends" data-legend2={swap}>
      {swap ? legends : children}
      <span aria-hidden="true" data-slot="key-legend-light" data-legend2={swap}>
        {legends}
      </span>
    </span>
  );
}

/** A small light on a key. It only decorates: the text or the state of the key says the same. */
export function KeyLamp({ led }: { led: KeyLed }) {
  return (
    <span
      aria-hidden="true"
      data-slot="key-led"
      data-state={led.state}
      data-position={led.position ?? "left"}
      style={lampStyle(led)}
    />
  );
}

/** The light of an `inside` one, over the whole face. */
export function KeyWash({ led }: { led?: KeyLed }) {
  if (led?.position !== "inside" || led.state === "off") return null;
  return <span aria-hidden="true" data-slot="key-led-wash" style={lampStyle(led)} />;
}

function lampStyle({ state, tone = "signal", rate = state === "pulse" ? 0.8 : 2 }: KeyLed) {
  return {
    "--led-tone": tint(tone),
    "--led-time": `${1 / between(rate, 0.1, 10)}s`,
  } as React.CSSProperties;
}
/** Enter does not press a button on screen. This marks it while any of its two keys is down. */
export const pressMarks = {
  onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
    const { currentTarget: key } = event;
    if (
      (event.key === "Enter" || event.key === " ") &&
      !key.matches(":disabled, [aria-disabled='true']")
    )
      key.dataset.down = "";
  },
  onKeyUp: (event: React.KeyboardEvent<HTMLElement>) => {
    delete event.currentTarget.dataset.down;
  },
  onBlur: (event: React.FocusEvent<HTMLElement>) => {
    delete event.currentTarget.dataset.down;
  },
};

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

/** What a key answers besides going down. It listens to the control around it. */
export function KeyFeedbackLayer({
  feedback,
  still,
  drive,
}: {
  feedback: "ripple" | "sheen" | "glow";
  still: boolean;
  /** The one of `useEngineTransitions`. */
  drive: (animation: Animation) => void;
}) {
  const layer = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    const box = layer.current;
    const key = box?.parentElement;
    const mark = box?.firstElementChild as HTMLElement | null;
    if (!box || !key || !mark || still) return;
    const listeners = new AbortController();
    const listen = <Name extends keyof HTMLElementEventMap>(
      name: Name,
      run: (event: HTMLElementEventMap[Name]) => void,
    ) => key.addEventListener(name, run, { signal: listeners.signal });
    const off = () => key.matches(":disabled, [aria-disabled='true']");
    let held = false;
    const move = (frames: PropertyIndexedKeyframes, duration: number) =>
      drive(mark.animate(frames, { duration, easing: EASE }));

    const ripple = (x: number, y: number) => {
      const { width, height } = box.getBoundingClientRect();
      const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
      Object.assign(mark.style, {
        left: `${x - reach}px`,
        top: `${y - reach}px`,
        width: `${reach * 2}px`,
        height: `${reach * 2}px`,
      });
      move({ scale: ["0.08", "1"] }, 300);
    };
    const fade = (duration: number) => {
      held = false;
      move({ opacity: [0.7, 0] }, duration);
      mark.style.opacity = "0";
    };
    const sheen = () =>
      move({ translate: ["-100% 0", `${box.clientWidth}px 0`], opacity: [1, 1] }, 280);

    if (feedback === "ripple") {
      listen("pointerdown", (event) => {
        if (event.button !== 0 || off()) return;
        const { left, top } = box.getBoundingClientRect();
        held = true;
        mark.style.opacity = "0.7";
        ripple(event.clientX - left, event.clientY - top);
      });
      for (const end of ["pointerup", "pointerleave", "pointercancel"] as const)
        listen(end, () => held && fade(200));
      listen("click", (event) => {
        // From the keyboard it starts in the middle.
        if (event.detail > 0 || off()) return;
        ripple(box.clientWidth / 2, box.clientHeight / 2);
        fade(300);
      });
    } else if (feedback === "sheen") {
      listen("pointerenter", (event) => {
        if (event.pointerType === "mouse" && !off()) sheen();
      });
      listen("focus", () => {
        if (key.matches(":focus-visible") && !off()) sheen();
      });
    } else {
      listen("click", () => {
        if (!off()) move({ opacity: [1, 0], scale: ["0.97", "1.05"] }, 260);
      });
    }
    return () => listeners.abort();
  }, [feedback, still, drive]);
  return (
    <span ref={layer} aria-hidden="true" data-slot="key-feedback" data-feedback={feedback}>
      <span />
    </span>
  );
}
