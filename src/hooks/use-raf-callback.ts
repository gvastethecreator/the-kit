import * as React from "react";
import { useLatest } from "@/hooks/use-latest";

/** Calls it once per frame at most, with the latest arguments. `flush` runs what waits now and `cancel` drops it. */
export function useRafCallback<Args extends unknown[]>(callback: (...args: Args) => void) {
  const latest = useLatest(callback);
  const [run] = React.useState(() => {
    let frame = 0;
    let waiting: Args | null = null;
    const flush = () => {
      cancelAnimationFrame(frame);
      const args = waiting;
      frame = 0;
      waiting = null;
      if (args) latest.current(...args);
    };
    const cancel = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      waiting = null;
    };
    const schedule = (...args: Args) => {
      waiting = args;
      frame ||= requestAnimationFrame(flush);
    };
    return Object.assign(schedule, { flush, cancel });
  });
  React.useEffect(() => run.cancel, [run]);
  return run;
}
