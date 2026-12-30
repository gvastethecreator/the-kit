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
    [step, go] = React.useState(0);
  const name = React.useId(),
    legend = React.useRef<HTMLLegendElement>(null),
    moved = React.useRef(false);
  React.useLayoutEffect(() => {
    if (moved.current) legend.current?.focus();
  }, [step]);
  const q = questions[step];
  if (!q) return null;
  const { id } = q;
  const values = answers[q.id] ?? [],
    done = step === questions.length - 1;
  function change(v: string[]) {
    set({ ...answers, [id]: v });
  }
  function advance(skipped: boolean) {
    if (pending) return;
    const result = skipped ? { ...answers, [id]: [] } : answers;
    set(result);
    moved.current = true;
    if (!done) go(step + 1);
    else onComplete(result);
  }
  return (
    <form
      data-slot="questionnaire"
      onSubmit={(e) => {
        e.preventDefault();
        if (values.some((v) => v.trim())) advance(false);
      }}
    >
      <fieldset key={q.id} disabled={pending}>
        <legend ref={legend} tabIndex={-1}>
          <small>
            {step + 1} / {questions.length}
          </small>
          {q.title}
        </legend>
        {q.options?.length ? (
          q.options.map((option) => (
            <label key={option}>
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
            aria-label={q.title}
            rows={3}
            value={values[0] ?? ""}
            onChange={(e) => change([e.target.value])}
          />
        )}
        <div>
          {step > 0 && (
            <button
              type="button"
              onClick={() => {
                moved.current = true;
                go(step - 1);
              }}
            >
              {back}
            </button>
          )}
          {q.optional && (
            <button type="button" onClick={() => advance(true)}>
              {skip}
            </button>
          )}
          <button type="submit" disabled={!values.some((v) => v.trim())}>
            {done ? submit : next}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
