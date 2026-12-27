"use client";
import "./slider.css";
import type * as React from "react";
import {
  Slider as Root,
  SliderControl,
  SliderTrack,
  SliderIndicator,
  SliderThumb,
} from "@ui-sdk/react/slider";
export {
  SliderControl,
  SliderTrack,
  SliderIndicator,
  SliderThumb,
  SliderValue,
} from "@ui-sdk/react/slider";
export function Slider<Value extends number | number[] = number | number[]>({
  children,
  labels,
  ...p
}: React.ComponentProps<typeof Root<Value>> & { labels?: string[] }) {
  const value = p.value ?? p.defaultValue;
  return (
    <Root {...p}>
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
