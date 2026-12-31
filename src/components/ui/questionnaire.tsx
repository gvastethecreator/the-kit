"use client";
import "./questionnaire.css";
import * as React from "react";
type Question = {
  id: string;
  title: string;
  options?: string[];
  multiple?: boolean;
  optional?: boolean;
};
type Answers = Record<string, string[]>;
export function Questionnaire({
  questions,
  onComplete,
  back = "Back",
  next = "Next",
  submit = "Submit",
  skip = "Skip",
  pending = false,
}: {
  questions: Question[];
  onComplete: (answers: Answers) => void;
  back?: string;
  next?: string;
  submit?: string;
  skip?: string;
  pending?: boolean;
}) {
  const [answers, set] = React.useState<Answers>({}),
    [step, go] = React.useState(0),
    [way, turn] = React.useState<"next" | "back">();
  const name = React.useId(),
    legend = React.useRef<HTMLLegendElement>(null),
    foot = React.useRef<HTMLDivElement>(null),
    slide = React.useRef<Animation>(null),
    // Where the buttons were before the question changed.
    place = React.useRef<number>(null);
  React.useLayoutEffect(() => {
    const row = foot.current;
    if (!row || place.current === null) return;
    slide.current?.cancel();
    const far = place.current - row.getBoundingClientRect().top;
    place.current = null;
    legend.current?.focus();
    if (far && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      slide.current = row.animate(
        { translate: [`0 ${far}px`, "0 0"] },
        { duration: 260, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      );
  }, [step]);
  const q = questions[step];
  if (!q) return null;
  const { id } = q;
  const values = answers[q.id] ?? [],
    done = step === questions.length - 1;
  function change(v: string[]) {
    set({ ...answers, [id]: v });
  }
  function move(to: number) {
    place.current = foot.current!.getBoundingClientRect().top;
    turn(to > step ? "next" : "back");
    go(to);
  }
  function advance(skipped: boolean) {
    if (pending) return;
    const result = skipped ? { ...answers, [id]: [] } : answers;
    set(result);
    if (!done) move(step + 1);
    else onComplete(result);
  }
  return (
    <form
      data-slot="questionnaire"
      data-way={way}
      onSubmit={(e) => {
        e.preventDefault();
        if (values.some((v) => v.trim())) advance(false);
      }}
    >
      <fieldset disabled={pending}>
        <legend ref={legend} tabIndex={-1}>
          <small>
            {step + 1} / {questions.length}
          </small>
          <span key={q.id} data-from={way}>
            {q.title}
          </span>
        </legend>
        {q.options?.length ? (
          q.options.map((option) => (
            <label key={`${q.id} ${option}`} data-from={way}>
              <input
                type={q.multiple ? "checkbox" : "radio"}
                name={name}
                value={option}
                checked={values.includes(option)}
                onChange={(e) =>
                  change(
                    !q.multiple
                      ? [option]
                      : e.target.checked
                        ? [...values, option]
                        : values.filter((s) => s !== option),
                  )
                }
              />
              {option}
            </label>
          ))
        ) : (
          <textarea
            key={q.id}
            data-from={way}
            aria-label={q.title}
            rows={3}
            value={values[0] ?? ""}
            onChange={(e) => change([e.target.value])}
          />
        )}
        <div ref={foot}>
          <button type="button" hidden={!step} onClick={() => move(step - 1)}>
            {back}
          </button>
          <button type="button" hidden={!q.optional} onClick={() => advance(true)}>
            {skip}
          </button>
          <button type="submit" disabled={!values.some((v) => v.trim())}>
            {done ? submit : next}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
