import * as React from "react";
import { useLatest } from "./use-latest";
export function useInlineDirectionChange(
  ref: React.RefObject<HTMLElement | null>,
  enabled: boolean,
  onChange: (rtl: boolean) => void,
) {
  const change = useLatest(onChange);
  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    return observeInlineDirection(element, (rtl) => change.current(rtl));
  }, [ref, enabled, change]);
}
export function useInlineRtl(
  ref: React.RefObject<HTMLElement | null>,
  enabled = true,
  onChange?: (rtl: boolean) => void,
) {
  const change = useLatest(onChange);
  const [rtl, setRtl] = React.useState(false);
  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    setRtl(getComputedStyle(element).direction === "rtl");
    return observeInlineDirection(element, (next) => {
      change.current?.(next);
      setRtl(next);
    });
  }, [ref, enabled, change]);
  return enabled && rtl;
}
export function observeInlineDirection(element: HTMLElement, onChange: (rtl: boolean) => void) {
  let direction = getComputedStyle(element).direction;
  const observer = new MutationObserver(() => {
    watch();
    const next = getComputedStyle(element).direction;
    if (next === direction) return;
    direction = next;
    onChange(next === "rtl");
  });
  function watch() {
    observer.disconnect();
    for (let node: HTMLElement | null = element; node; node = node.parentElement) {
      observer.observe(node, { attributeFilter: ["dir"] });
      if (node.dir === "ltr" || node.dir === "rtl") break;
    }
  }
  watch();
  return () => observer.disconnect();
}
