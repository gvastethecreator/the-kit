"use client";
import "./copy-button.css";
import * as React from "react";
import { Check, Copy, X } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { announce } from "@/lib/announce";

type CopyState = "idle" | "copied" | "error";
type CopyValue = string | (() => string | Promise<string>);

async function write(text: string) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  // A page without https has no clipboard.
  const field = document.createElement("textarea");
  field.value = text;
  field.style.cssText = "position:fixed;opacity:0";
  const focused = document.activeElement;
  document.body.append(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  if (!copied) throw new Error("The browser did not copy");
}

/** Copies, and says for a moment how it went. */
export function useCopy(duration = 1600) {
  const [state, setState] = React.useState<CopyState>("idle");
  const attempt = React.useRef(0);
  const timer = React.useRef<number | undefined>(undefined);
  React.useEffect(
    () => () => {
      attempt.current = -1;
      window.clearTimeout(timer.current);
    },
    [],
  );
  const copy = async (value: CopyValue) => {
    const mine = ++attempt.current;
    let copied = true;
    try {
      await write(typeof value === "string" ? value : await value());
    } catch {
      copied = false;
    }
    // Another click, or the button is gone.
    if (mine !== attempt.current) return copied;
    setState(copied ? "copied" : "error");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), duration);
    return copied;
  };
  return { state, copy };
}

export type CopyButtonProps = Omit<
  ButtonProps,
  "value" | "status" | "asChild" | "pendingLabel" | "successLabel" | "errorLabel"
> & {
  value: CopyValue;
  copiedLabel?: string;
  errorLabel?: string;
  onCopied?: () => void;
};

/** Keeps its size while it says that it copied. Without children it is an icon and needs an aria-label. */
export function CopyButton({
  value,
  copiedLabel = "Copied",
  errorLabel = "Could not copy",
  onCopied,
  onClick,
  children,
  variant = "secondary",
  size,
  ...props
}: CopyButtonProps) {
  const { state, copy } = useCopy();
  return (
    <Button
      {...props}
      variant={variant}
      size={size ?? (children === null || children === undefined ? "icon" : "default")}
      data-copy={state}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        void copy(value).then((copied) => {
          announce(copied ? copiedLabel : errorLabel);
          if (copied) onCopied?.();
        });
      }}
    >
      <span data-slot="copy-button-icon" aria-hidden="true">
        <Copy data-on={state === "idle" || undefined} />
        <Check data-on={state === "copied" || undefined} />
        <X data-on={state === "error" || undefined} />
      </span>
      {children !== null && children !== undefined && (
        <span data-slot="copy-button-text">
          <span data-on={state !== "copied" || undefined}>{children}</span>
          <span aria-hidden="true" data-on={state === "copied" || undefined}>
            {copiedLabel}
          </span>
        </span>
      )}
    </Button>
  );
}
