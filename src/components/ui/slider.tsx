"use client";
import "./slider.css";
import * as React from "react";
import {
  Slider as Root,
  SliderControl,
  SliderTrack,
  SliderIndicator,
  SliderThumb,
} from "@ui-sdk/react/slider";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import { useControlSkin } from "@/lib/control-skin";
import { SkinSlider, type SkinSliderOptions } from "@/lib/skin-slider";
export {
  SliderControl,
  SliderTrack,
  SliderIndicator,
  SliderThumb,
  SliderValue,
} from "@ui-sdk/react/slider";
export type {
  SliderCapColor,
  SliderCapStyle,
  SliderDetents,
  SliderMark,
  SliderMaterial,
  SliderThumbVariant,
  SliderTrackVariant,
} from "@/lib/skin-slider";
type Value = number | number[];
/** What the plain slider does not have. Any of them, or a skin, brings the other one. */
const OPTIONS = [
  "appearance",
  "trackVariant",
  "trackSize",
  "fillThickness",
  "thumbVariant",
  "capStyle",
  "material",
  "capColor",
  "highlight",
  "capWidth",
  "capLength",
  "renderThumb",
  "showValue",
  "marks",
  "detents",
  "quantize",
  "origin",
  "returnTo",
  "modulation",
  "locked",
  "pickup",
  "resetValue",
  "wheel",
  "onLimitHit",
  "onDetentHit",
  "elastic",
  "limitFeedback",
  "thumbCollisionBehavior",
] as const satisfies readonly (keyof SkinSliderOptions)[];
export type SliderProps<V extends Value = Value> = React.ComponentProps<typeof Root<V>> &
  SkinSliderOptions<V>;
export function Slider<V extends Value = Value>(props: SliderProps<V>) {
  const skin = useControlSkin(props.skin);
  if (!props.children && (skin !== "flat" || OPTIONS.some((name) => props[name] !== undefined)))
    return <SkinSlider<V> {...props} skin={skin} />;
  return <PlainSlider<V> {...props} />;
}
function PlainSlider<V extends Value>({
  children,
  labels,
  skin: _,
  animationEngine,
  ref,
  ...p
}: SliderProps<V>) {
  const { root } = useEngineTransitions(animationEngine, ref);
  const value = p.value ?? p.defaultValue;
  return (
    <Root {...p} {...root}>
      {children ?? (
        <SliderControl>
          <SliderTrack>
            <SliderIndicator />
          </SliderTrack>
          {Array.from({ length: Array.isArray(value) ? value.length : 1 }, (_, index) => (
            <SliderThumb
              key={index}
              index={index}
              aria-label={labels?.[index] ?? p["aria-label"]}
            />
          ))}
        </SliderControl>
      )}
    </Root>
  );
}
