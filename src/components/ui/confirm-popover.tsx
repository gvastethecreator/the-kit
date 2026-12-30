"use client";
import "./confirm-popover.css";
import * as React from "react";
import { Button } from "@/components/ui/button";

export type ConfirmPopoverProps = Omit<
  React.ComponentProps<"div">,
  "children" | "popover" | "ref" | "title"
> & {
  /** The question: "Delete this layer?". */
  title: React.ReactNode;
  description?: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** For what cannot be undone. The focus starts on the way out. */
  destructive?: boolean;
  /** It waits for a promise, and stays open if it fails. */
  onConfirm: () => unknown;
  /** The button that opens it. */
  children: React.ReactElement<React.ComponentProps<"button">>;
};

const GAP = 8;

/** Asks next to the button, without covering the screen. */
export function ConfirmPopover({
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  children,
  className,
  ...props
}: ConfirmPopoverProps) {
  const id = React.useId();
  const popup = React.useRef<HTMLDivElement>(null);
  const cancel = React.useRef<HTMLButtonElement>(null);
  const confirm = React.useRef<HTMLButtonElement>(null);
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const place = React.useCallback(() => {
    const node = popup.current;
    const trigger = document.querySelector(`[popovertarget="${CSS.escape(id)}"]`);
    if (!node || !trigger) return;
    const box = trigger.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    // By its edges, so it does not have to be measured before it is seen.
    const above = clientHeight - box.bottom < 180 && box.top > clientHeight - box.bottom;
    const end = box.left + box.width / 2 > clientWidth / 2;
    node.dataset.side = above ? "top" : "bottom";
    node.dataset.align = end ? "end" : "start";
    Object.assign(node.style, {
      top: above ? "auto" : `${box.bottom + GAP}px`,
      bottom: above ? `${clientHeight - box.top + GAP}px` : "auto",
      left: end ? "auto" : `${Math.max(GAP, box.left)}px`,
      right: end ? `${Math.max(GAP, clientWidth - box.right)}px` : "auto",
    });
  }, [id]);

  React.useEffect(() => {
    if (!open) return;
    addEventListener("scroll", place, { capture: true, passive: true });
    addEventListener("resize", place);
    return () => {
      removeEventListener("scroll", place, { capture: true });
      removeEventListener("resize", place);
    };
  }, [open, place]);

  const accept = async () => {
    setPending(true);
    try {
      await onConfirm();
      popup.current?.hidePopover();
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      {React.cloneElement(children, {
        popoverTarget: id,
        "aria-haspopup": "dialog",
        "aria-expanded": open,
      })}
      <div
        {...props}
        ref={popup}
        id={id}
        popover="auto"
        role={destructive ? "alertdialog" : "dialog"}
        aria-labelledby={`${id}-title`}
        aria-describedby={description ? `${id}-description` : undefined}
        aria-busy={pending || undefined}
        data-slot="confirm-popover"
        className={className}
        onBeforeToggle={(event) => {
          if (event.newState === "open") place();
        }}
        onToggle={(event) => {
          const opened = event.newState === "open";
          setOpen(opened);
          if (opened) (destructive ? cancel : confirm).current?.focus();
        }}
        onKeyDown={(event) => {
          // The browser closes it. The app must not take the same key.
          if (event.key === "Escape") event.stopPropagation();
        }}
      >
        <p id={`${id}-title`} data-slot="confirm-popover-title">
          {title}
        </p>
        {description && (
          <p id={`${id}-description`} data-slot="confirm-popover-description">
            {description}
          </p>
        )}
        <div data-slot="confirm-popover-actions">
          <Button
            ref={cancel}
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => popup.current?.hidePopover()}
          >
            {cancelLabel}
          </Button>
          <Button
            ref={confirm}
            size="sm"
            variant={destructive ? "destructive" : "default"}
            status={pending ? "pending" : "idle"}
            onClick={accept}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </>
  );
}
