"use client";
import "./inline-edit.css";
import * as React from "react";
import { Pencil } from "lucide-react";

export type InlineEditProps = Omit<
  React.ComponentProps<"span">,
  "children" | "defaultValue" | "onChange"
> & {
  value: string;
  /** Once, when it is saved and it changed. */
  onValueCommit: (value: string) => void;
  /** What it is: "Name of the layer". */
  label: string;
  /** Shown in place of an empty text. */
  placeholder?: string;
  /** Several lines: Enter adds one, Ctrl or Cmd and Enter saves. */
  multiline?: boolean;
  /** Lets an empty text be saved. Without it, the text goes back to what it was. */
  allowEmpty?: boolean;
  disabled?: boolean;
};

/** A text that is written where it is read. Leaving it saves it, and Escape goes back. */
export function InlineEdit({
  value,
  onValueCommit,
  label,
  placeholder = label,
  multiline = false,
  allowEmpty = false,
  disabled,
  className,
  ...props
}: InlineEditProps) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const done = React.useRef(false);
  const editing = draft !== null;

  const start = () => {
    done.current = false;
    setDraft(value);
  };
  const finish = (save: boolean, refocus: boolean) => {
    // The field loses focus when it goes away.
    if (done.current || draft === null) return;
    done.current = true;
    const next = draft.trim();
    setDraft(null);
    if (save && next !== value && (next || allowEmpty)) onValueCommit(next);
    if (refocus) requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
  };
  const field = {
    "data-slot": "inline-edit-field",
    "aria-label": label,
    placeholder,
    autoComplete: "off",
    value: draft ?? "",
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft(event.currentTarget.value),
    onBlur: () => finish(true, false),
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.nativeEvent.isComposing) return;
      const enter = event.key === "Enter" && (!multiline || event.ctrlKey || event.metaKey);
      if (!enter && event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      finish(enter, true);
    },
  };
  const open = (node: HTMLInputElement | HTMLTextAreaElement | null) => {
    if (!node || document.activeElement === node) return;
    node.focus({ preventScroll: true });
    node.select();
  };
  // Kept as one function, so that it only runs when the field appears.
  const [ref] = React.useState(() => open);

  return (
    <span
      {...props}
      data-slot="inline-edit"
      data-editing={editing || undefined}
      data-multiline={multiline || undefined}
      className={className}
    >
      {!editing ? (
        <>
          <button
            ref={button}
            type="button"
            data-slot="inline-edit-text"
            data-empty={!value || undefined}
            aria-label={`${label}: ${value || placeholder}`}
            title={label}
            disabled={disabled}
            onClick={start}
          >
            {value || placeholder}
          </button>
          {!disabled && <Pencil aria-hidden="true" data-slot="inline-edit-mark" />}
        </>
      ) : multiline ? (
        <textarea {...field} ref={ref} rows={1} />
      ) : (
        // Its copy gives the field the width of the text.
        <>
          <span data-slot="inline-edit-size" aria-hidden="true">
            {draft || placeholder}
          </span>
          <input {...field} ref={ref} size={1} />
        </>
      )}
    </span>
  );
}
