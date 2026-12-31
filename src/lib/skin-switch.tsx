import "./material.css";
import "./skin-switch.css";
import type * as React from "react";

/** The lights of a switch. They only decorate: the switch says its state. */
export function SwitchLeds({
  led,
  checked,
  offTone,
  device,
  small,
}: {
  led: boolean | "on" | "off" | "both";
  checked: boolean;
  offTone: string;
  device: boolean;
  /** The dot of `indicator`. A lamp of `led` is larger. */
  small: boolean;
}) {
  const lamp = (kind: "on" | "off", lit: boolean, tone: string) => (
    <span
      aria-hidden="true"
      data-slot="switch-led"
      data-kind={kind}
      data-lit={lit ? "" : undefined}
      data-place={device ? "beside" : "track"}
      data-small={small ? "" : undefined}
      style={{ "--led-tone": `var(--${tone})` } as React.CSSProperties}
    />
  );
  return (
    <>
      {(led === "off" || led === "both") && lamp("off", !checked, offTone)}
      {(led === true || led === "on" || led === "both") && lamp("on", checked, "signal")}
    </>
  );
}

/** The switch of a device: the hole and what moves in it. */
export function SwitchWell({
  appearance,
  children,
}: {
  appearance: "lever" | "rocker" | "slide" | "key";
  children?: React.ReactNode;
}) {
  return (
    <span aria-hidden="true" data-slot="switch-well">
      <span data-slot="switch-part">
        <span data-slot="switch-mark">
          {children ??
            (appearance === "rocker" && (
              <>
                <span>O</span>
                <span>I</span>
              </>
            ))}
        </span>
      </span>
    </span>
  );
}
