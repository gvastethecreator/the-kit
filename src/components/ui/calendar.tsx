"use client";
import "@/lib/material.css";
import "./calendar.css";
import * as React from "react";
import * as Primitive from "@ui-sdk/react/calendar";
import { useFieldControl } from "@ui-sdk/react/field";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import { useComposedRefs } from "@/lib/compose-refs";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";
export {
  CalendarGrid,
  CalendarHeading,
  CalendarMonthSelect,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
  CalendarYearSelect,
  createCalendarController,
} from "@ui-sdk/react/calendar";

const LightContext = React.createContext(false);
const BoardContext = React.createContext<
  Pick<CalendarProps, "renderDay" | "dayText" | "locale" | "today"> | undefined
>(undefined);

export type CalendarProps = React.ComponentProps<typeof Primitive.Calendar> & {
  /** `flat` is the look of the-kit. `instrument` lights the days. */
  skin?: ControlSkin;
  /** On a raised frame, with a line around, or with nothing: for a card that is already there. */
  variant?: "default" | "panel" | "outline";
  /** How big its days are. In a narrow place they share what there is. */
  density?: "compact" | "default" | "comfortable";
  /** The month in words, menus to go far, or nothing when the page already says it. */
  captionLayout?: "label" | "dropdown" | "dropdown-months" | "dropdown-years" | "none";
  showWeekNumber?: boolean;
  /** The weeks of another month come in from their side. */
  monthTransition?: "slide" | "none";
  /** What goes inside each day, under its number. The days grow to hold it. */
  renderDay?: (date: string) => React.ReactNode;
  /** What a screen reader says after the date, for what `renderDay` draws. */
  dayText?: (date: string) => string | undefined;
  invalid?: boolean;
  labels?: Partial<typeof CALENDAR_LABELS>;
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
};
export const CALENDAR_LABELS = {
  previous: "Previous month",
  next: "Next month",
  month: "Month",
  year: "Year",
  week: "Week",
};

export function Calendar({
  skin: ownSkin,
  variant,
  density,
  captionLayout = "label",
  showWeekNumber = false,
  monthTransition,
  renderDay,
  dayText,
  invalid,
  labels: ownLabels,
  animationEngine,
  motion,
  months = 1,
  disabled,
  children,
  style,
  ref,
  ...props
}: CalendarProps) {
  const chosen = useControlSkin(ownSkin);
  const skin = chosen === "instrument" ? chosen : undefined;
  const labels = { ...CALENDAR_LABELS, ...ownLabels };
  const { motion: timing, motionStyle } = useMotion(motion);
  const element = React.useRef<HTMLDivElement>(null);
  const composed = useComposedRefs(ref as React.Ref<HTMLDivElement>, element);
  const { root, drive } = useEngineTransitions<HTMLDivElement>(animationEngine, composed);
  const slides = (monthTransition ?? (skin ? "slide" : "none")) === "slide";

  // In a Field it takes the name and the state of the Field. One with a name of its own does not.
  const control = useFieldControl();
  const field = props["aria-label"] || props["aria-labelledby"] ? undefined : control;
  const said = field?.props({ id: props.id }) as
    | (React.AriaAttributes & { id?: string })
    | undefined;
  const [labelId, setLabelId] = React.useState<string>();
  const fieldId = said?.id;
  React.useEffect(() => {
    // A `label` names only what has a value in a form, so the group points at it.
    setLabelId(
      fieldId ? document.querySelector(`label[for="${CSS.escape(fieldId)}"]`)?.id : undefined,
    );
  }, [fieldId]);
  const wrong = invalid ?? (said?.["aria-invalid"] === true || said?.["aria-invalid"] === "true");

  const slide = (way: number) => {
    if (!slides || timing.config.reducedMotion) return;
    const from = way * (getComputedStyle(element.current!).direction === "rtl" ? -12 : 12);
    for (const weeks of element.current!.querySelectorAll("tbody"))
      drive(
        weeks.animate(
          [
            { opacity: 0, translate: `${from}px 0` },
            { opacity: 1, translate: "0 0" },
          ],
          {
            duration: timing.scaleDuration(200),
            easing: timing.easeCss,
          },
        ),
      );
  };
  const dressed = skin || captionLayout !== "label" || showWeekNumber || months > 1 || renderDay;
  const count = Math.max(1, Math.floor(months) || 1);
  const body = (month: string) => (
    <>
      <MonthWatch month={month} onTurn={slide} />
      {children !== undefined ? (
        (children as React.ReactNode)
      ) : !dressed ? (
        <Plain labels={ownLabels && labels} />
      ) : (
        <>
          {captionLayout === "none" ? null : (
            <div data-slot="calendar-header">
              <Primitive.CalendarPrevious aria-label={labels.previous} />
              {captionLayout === "label" ? (
                <Primitive.CalendarHeading>
                  {(state) => withYear(state.label)}
                </Primitive.CalendarHeading>
              ) : (
                <div data-slot="calendar-menus">
                  {captionLayout === "dropdown-years" ? null : (
                    <Primitive.CalendarMonthSelect aria-label={labels.month} />
                  )}
                  {captionLayout === "dropdown-months" ? null : (
                    <Primitive.CalendarYearSelect aria-label={labels.year} />
                  )}
                </div>
              )}
              <Primitive.CalendarNext aria-label={labels.next} />
            </div>
          )}
          <div data-slot="calendar-months">
            {Array.from({ length: count }, (_, offset) => (
              <Month
                key={offset}
                offset={offset}
                title={count > 1}
                week={showWeekNumber ? labels.week : undefined}
              />
            ))}
          </div>
        </>
      )}
    </>
  );
  // As it is today, unless somebody asks for something else.
  const plain =
    !dressed && !slides && !ownLabels && (children === undefined || typeof children === "function");
  const { locale, today } = props;
  const calendar = (
    <LightContext.Provider value={Boolean(skin)}>
      <Primitive.Calendar
        {...props}
        {...(field && {
          role: "group",
          id: fieldId,
          "aria-labelledby": said?.["aria-labelledby"] ?? labelId,
          "aria-describedby": said?.["aria-describedby"],
        })}
        {...root}
        months={months}
        disabled={disabled ?? field?.disabled}
        data-skin={skin}
        data-machined={skin ? "" : undefined}
        data-dressed={dressed ? "" : undefined}
        data-weeks={showWeekNumber ? "" : undefined}
        data-board={renderDay ? "" : undefined}
        data-titles={count > 1 && captionLayout === "label" ? "" : undefined}
        data-variant={variant ?? (skin ? "default" : undefined)}
        data-density={density ?? (skin ? "default" : undefined)}
        data-invalid={wrong ? "" : undefined}
        style={
          motion === undefined || typeof style === "function" ? style : { ...motionStyle, ...style }
        }
      >
        {plain
          ? children
          : (state) => (typeof children === "function" ? children(state) : body(state.month))}
      </Primitive.Calendar>
    </LightContext.Provider>
  );
  return renderDay ? (
    <BoardContext.Provider value={{ renderDay, dayText, locale, today }}>
      {calendar}
    </BoardContext.Provider>
  ) : (
    calendar
  );
}

function Plain({ labels }: { labels?: typeof CALENDAR_LABELS }) {
  return (
    <>
      <div>
        <Primitive.CalendarPrevious aria-label={labels?.previous} />
        <Primitive.CalendarHeading />
        <Primitive.CalendarNext aria-label={labels?.next} />
      </div>
      <Primitive.CalendarGrid />
    </>
  );
}

/** Says which way the month went, after the days of the new one are there. */
function MonthWatch({ month, onTurn }: { month: string; onTurn: (way: number) => void }) {
  const last = React.useRef(month);
  React.useLayoutEffect(() => {
    if (last.current === month) return;
    const way = month > last.current ? 1 : -1;
    last.current = month;
    onTurn(way);
  });
  return null;
}

/** The year goes apart, so that a skin can write it in another way. */
const withYear = (label: string) =>
  label.split(/(\d{4})/).map((part, index) =>
    index % 2 ? (
      <span key={index} data-slot="calendar-year">
        {part}
      </span>
    ) : (
      part
    ),
  );
/** The number of a week: the one of its Thursday when it starts on Monday, and the one of its last day if not. */
function weekNumber(first: string) {
  const day = new Date(`${first}T00:00:00Z`);
  const count = new Date(day);
  count.setUTCDate(day.getUTCDate() + (day.getUTCDay() === 1 ? 3 : 6));
  return Math.floor((count.getTime() - Date.UTC(count.getUTCFullYear(), 0, 1)) / 604_800_000) + 1;
}
function Month({ offset, title, week }: { offset: number; title: boolean; week?: string }) {
  return (
    <Primitive.CalendarGrid offset={offset}>
      {(state) => (
        <>
          {title ? <caption>{withYear(state.label)}</caption> : null}
          <Primitive.CalendarWeekdays>
            {(index) => (
              <>
                {week && !index ? (
                  <th scope="col" data-slot="calendar-week-number" aria-label={week} />
                ) : null}
                <Primitive.CalendarWeekday index={index} />
              </>
            )}
          </Primitive.CalendarWeekdays>
          {!week ? (
            <Primitive.CalendarWeeks>
              {(cell) => <CalendarDay value={cell.date} />}
            </Primitive.CalendarWeeks>
          ) : (
            <tbody>
              {state.weeks.map((cells) => (
                <tr key={cells[0]!.date}>
                  <th scope="row" data-slot="calendar-week-number">
                    {weekNumber(cells[0]!.date)}
                  </th>
                  {cells.map((cell) =>
                    cell.hidden ? (
                      <td key={cell.date} />
                    ) : (
                      <CalendarDay key={cell.date} value={cell.date} />
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          )}
        </>
      )}
    </Primitive.CalendarGrid>
  );
}

/** A day. Among instruments it has its light, and with `renderDay` what happened in it. */
export function CalendarDay({
  children,
  ...props
}: React.ComponentProps<typeof Primitive.CalendarDay>) {
  const lit = React.useContext(LightContext);
  const board = React.useContext(BoardContext);
  if (board?.renderDay && children === undefined) {
    const said = board.dayText?.(props.value);
    const date = new Date(`${props.value}T00:00:00Z`);
    return (
      <Primitive.CalendarDay
        {...props}
        {...(said && { "aria-label": "" })}
        data-future={(board.today && props.value > board.today) || undefined}
      >
        {(state) => (
          <>
            {said && (
              <span className="sr-only">
                {`${date.toLocaleDateString(board.locale, { dateStyle: "full", timeZone: "UTC" })}: ${said}`}
              </span>
            )}
            <span aria-hidden="true" data-slot="calendar-day-board">
              <span data-slot="calendar-day-label">{state.label}</span>
              {board.renderDay!(props.value)}
            </span>
          </>
        )}
      </Primitive.CalendarDay>
    );
  }
  if (!lit) return <Primitive.CalendarDay {...props}>{children}</Primitive.CalendarDay>;
  return (
    <Primitive.CalendarDay {...props} data-lights="">
      {(state) => (
        <>
          <span data-slot="calendar-day-light" aria-hidden="true" />
          <span data-slot="calendar-day-label">
            {typeof children === "function" ? children(state) : (children ?? state.label)}
          </span>
        </>
      )}
    </Primitive.CalendarDay>
  );
}
