"use client";
import "@/lib/material.css";
import "@/lib/field-skin.css";
import "./combobox.css";
import * as React from "react";
import { Combobox as Root } from "@ui-sdk/react/combobox";
import { ComboboxField, type ComboboxFieldProps } from "@/lib/combobox-field";
export type { ComboboxOption } from "@/lib/combobox-field";
export {
  ComboboxArrow,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxChipsOverflow,
  ComboboxClear,
  ComboboxContent,
  ComboboxCreate,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIcon,
  ComboboxItemIndicator,
  ComboboxItems,
  ComboboxItemText,
  ComboboxLabel,
  ComboboxList,
  ComboboxSelectAll,
  ComboboxSeparator,
  ComboboxStatus,
  ComboboxTrigger,
  ComboboxValue,
  ComboboxValueIcon,
} from "@ui-sdk/react/combobox";

export type ComboboxProps = ComboboxFieldProps;

/**
 * A text field that filters a list. Build it with its parts, or give it `options` to have a whole field, also with
 * many values as chips and with new ones.
 */
export function Combobox(props: ComboboxFieldProps): React.JSX.Element;
export function Combobox<T = string, Multiple extends boolean | undefined = false>(
  props: React.ComponentProps<typeof Root<T, Multiple>> & { options?: undefined },
): React.JSX.Element;
export function Combobox(props: object) {
  if ("options" in props && props.options)
    return <ComboboxField {...(props as ComboboxFieldProps)} />;
  return <Root {...(props as React.ComponentProps<typeof Root>)} />;
}
