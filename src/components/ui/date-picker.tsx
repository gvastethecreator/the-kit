"use client";
import "./date-picker.css";
import * as React from "react";
import { Calendar } from "./calendar";
import { Popover, PopoverTrigger, PopoverContent } from "./popover";
import { Button } from "./button";
type Options = Pick<
  React.ComponentProps<typeof Calendar>,
  "min" | "max" | "unavailable" | "weekStartsOn"
>;
export function DatePicker({
  value,
  defaultValue = null,
  onValueChange,
  placeholder = "Select a date",
  locale = "en",
  name,
  disabled,
  required,
  label,
  ...options
}: Options & {
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (date: string | null) => void;
  locale?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  label: string;
}) {
  const [local, change] = React.useState(defaultValue),
    [open, toggle] = React.useState(false);
  const date = value === undefined ? local : value;
  const text = date
    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(date + "T12:00:00"))
    : placeholder;
  const ref = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    let f = ref.current?.form;
    function reset() {
      change(defaultValue);
      toggle(false);
    }
    f?.addEventListener("reset", reset);
    return () => f?.removeEventListener("reset", reset);
  }, [defaultValue]);
  return (
    <div data-slot="date-picker">
      <Popover open={open} onOpenChange={toggle}>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              ref={ref}
              disabled={disabled}
              aria-label={label + ", " + text}
            >
              {text}
            </Button>
          }
        />
        <PopoverContent aria-label={label} data-name="date-panel">
          <Calendar
            locale={locale}
            value={date}
            {...options}
            onValueChange={(next) => {
              if (Array.isArray(next)) return;
              change(next);
              onValueChange?.(next);
              toggle(false);
            }}
          />
        </PopoverContent>
      </Popover>
      <input
        type="date"
        name={name}
        disabled={disabled}
        tabIndex={-1}
        required={required}
        aria-label={label}
        value={date ?? ""}
        onInvalid={(e) => {
          e.preventDefault();
          ref.current?.focus();
          toggle(true);
        }}
        onChange={(e) => {
          let d = e.currentTarget.value || null;
          change(d);
          onValueChange?.(d);
        }}
      />
    </div>
  );
}
