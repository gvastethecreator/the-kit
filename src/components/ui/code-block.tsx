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
        <button type="button" onClick={copy}>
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
