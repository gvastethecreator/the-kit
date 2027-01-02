"use client";
import "./swap-text.css";
import * as React from "react";

const partsOf = (text: string) => text.split(/(\s+)/);

/** A text that changes only the words that are different. The others stay still. */
export function SwapText({
  children,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & { children: string }) {
  const [shown, show] = React.useState({ text: children, turn: 0, fresh: [] as boolean[] });
  let now = shown;
  if (children !== shown.text) {
    const old = partsOf(shown.text);
    now = {
      text: children,
      turn: shown.turn + 1,
      fresh: partsOf(children).map((part, index) => part !== old[index]),
    };
    show(now);
  }
  return (
    <span data-slot="swap-text" {...props}>
      {partsOf(now.text).map((part, index) =>
        part.trim() ? (
          <span
            // Another key is another element, and that is what makes it come in.
            key={now.fresh[index] ? `${index}-${now.turn}` : index}
            data-slot="swap-text-part"
            data-new={now.fresh[index] || undefined}
          >
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </span>
  );
}
