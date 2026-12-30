"use client";
import "./filter-bar.css";
import * as React from "react";
import { Search, X } from "lucide-react";

/** A row for the search and the chips. */
export function FilterBar({ className, ...props }: React.ComponentProps<"div">) {
  return <div role="search" {...props} data-slot="filter-bar" className={className} />;
}

export type SearchFieldProps = Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "type" | "onChange"
> & {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  clearLabel?: string;
};

/** Escape clears it first. Once it is empty, Escape goes on to whatever is around. */
export function SearchField({
  label,
  value,
  onValueChange,
  clearLabel = "Clear",
  className,
  onKeyDown,
  ...props
}: SearchFieldProps) {
  const input = React.useRef<HTMLInputElement>(null);
  return (
    <div data-slot="search-field" className={className}>
      <Search aria-hidden="true" />
      <input
        placeholder={label}
        autoComplete="off"
        spellCheck={false}
        {...props}
        ref={input}
        type="search"
        aria-label={label}
        value={value}
        onChange={(event) => onValueChange(event.currentTarget.value)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.key !== "Escape" || !value || event.defaultPrevented) return;
          event.preventDefault();
          event.stopPropagation();
          onValueChange("");
        }}
      />
      {value && (
        <button
          type="button"
          aria-label={clearLabel}
          title={clearLabel}
          onClick={() => {
            onValueChange("");
            input.current?.focus();
          }}
        >
          <X aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export interface FilterOption<Id extends string> {
  id: Id;
  label: React.ReactNode;
  /** How many there are. */
  count?: number;
  disabled?: boolean;
}
export type FilterChipsProps<Id extends string> = Omit<
  React.ComponentProps<"div">,
  "children" | "defaultValue" | "onChange"
> & {
  label: string;
  options: readonly FilterOption<Id>[];
  /** The ones that are on. */
  value: readonly Id[];
  onValueChange: (value: Id[]) => void;
  /** Only one at a time. A click on it turns it off, unless `required`. */
  single?: boolean;
  required?: boolean;
};

export function FilterChips<Id extends string>({
  label,
  options,
  value,
  onValueChange,
  single = false,
  required = false,
  className,
  ...props
}: FilterChipsProps<Id>) {
  const press = (id: Id) => {
    const on = value.includes(id);
    if (on && required && value.length === 1) return;
    const rest = single ? [] : value.filter((each) => each !== id);
    onValueChange(on ? rest : [...rest, id]);
  };
  return (
    <div role="group" aria-label={label} {...props} data-slot="filter-chips" className={className}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          data-slot="filter-chip"
          aria-pressed={value.includes(option.id)}
          disabled={option.disabled}
          onClick={() => press(option.id)}
        >
          {option.label}
          {option.count !== undefined && <span>{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
