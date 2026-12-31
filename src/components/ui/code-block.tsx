"use client";
import "./code-block.css";
import * as React from "react";
export function CodeBlock({
  code,
  filename,
  language,
  lineNumbers = false,
  diff = false,
  copyLabel = "Copy",
  copiedLabel = "Copied",
  failureLabel = "Select the code to copy",
  ...rest
}: Omit<React.ComponentProps<"figure">, "children"> & {
  code: string;
  filename?: string;
  language?: string;
  lineNumbers?: boolean;
  diff?: boolean;
  copyLabel?: string;
  copiedLabel?: string;
  failureLabel?: string;
}) {
  const [result, set] = React.useState("");
  React.useEffect(() => {
    if (!result) return;
    const timeout = setTimeout(() => set(""), 2300);
    return () => clearTimeout(timeout);
  }, [result]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      set(copiedLabel);
    } catch {
      set(failureLabel);
    }
  }
  return (
    <figure data-slot="code-block" {...rest}>
      <figcaption>
        <span>{filename ?? language}</span>
        <button
          type="button"
          data-state={result === "" ? "idle" : result === copiedLabel ? "copied" : "failed"}
          onClick={copy}
        >
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <g data-part="sheets">
              <rect x="5.5" y="5.5" width="8.5" height="8.5" rx="2" />
              <path d="M10.5 5.5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v4.5a2 2 0 0 0 2 2h1.5" />
            </g>
            <path data-part="check" pathLength="1" strokeWidth="2" d="m3 8.5 3.3 3.3L13 4.5" />
          </svg>
          <span aria-live="polite">{result || copyLabel}</span>
        </button>
      </figcaption>
      <pre tabIndex={0}>
        <code data-language={language}>
          {code.split("\n").map((line, index) => (
            <span data-change={diff ? line.charAt(0) : undefined} key={index}>
              {lineNumbers && <i aria-hidden="true">{index + 1}</i>}
              {line}
              {"\n"}
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
}
