import * as React from "react";
import { useLatest } from "@/hooks/use-latest";

/** The wheel is at rest after this time without a notch. */
const REST = 320;

/**
 * A run of wheel notches is one edit: it commits once, when the wheel comes to rest. Call `finish` before something else
 * changes the value, so the commits keep the order of the edits. A value that comes from outside ends the run.
 */
export function useWheelRun<T>(
  current: T,
  onCommit: (value: T) => void,
  same: (left: T, right: T) => boolean = Object.is,
) {
  const latest = useLatest({ current, onCommit, same });
  const run = React.useRef<{ from: T; last: T; shown: boolean; timer: number } | null>(null);
  const before = React.useRef(current);
  React.useLayoutEffect(() => {
    const was = before.current;
    before.current = current;
    const now = run.current;
    if (!now || same(was, current)) return;
    if (now.shown && !same(current, now.last)) {
      window.clearTimeout(now.timer);
      run.current = null;
    } else now.shown = true;
  });
  const [actions] = React.useState(() => {
    const finish = () => {
      const now = run.current;
      if (!now) return;
      window.clearTimeout(now.timer);
      run.current = null;
      if (!latest.current.same(now.last, now.from)) latest.current.onCommit(now.last);
    };
    return {
      finish,
      /** The value of the run, before a render brings it. */
      last: () => run.current?.last,
      notch: (value: T) => {
        const now = run.current;
        window.clearTimeout(now?.timer);
        const from = now ? now.from : latest.current.current;
        run.current = {
          from,
          last: value,
          shown: latest.current.same(value, now ? now.last : from) && (now?.shown ?? true),
          timer: window.setTimeout(finish, REST),
        };
      },
    };
  });
  React.useEffect(() => actions.finish, [actions]);
  return actions;
}
