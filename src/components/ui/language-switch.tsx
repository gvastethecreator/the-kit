"use client";
import "./language-switch.css";
import * as React from "react";

export interface Language {
  /** "en", "es-AR". */
  code: string;
  /** In its own language: "Español". */
  label: string;
  /** What it shows. The code in capitals without it. */
  short?: string;
  /** The same page in that language. Without it, it is a button. */
  href?: string;
}

const stored = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key: string, code: string) => {
  try {
    localStorage.setItem(key, code);
  } catch {
    // Private windows: it lasts as long as the page.
  }
};

/** What was chosen and the languages of the browser are read once, when the page needs them. */
const still = () => () => {};

/** The first of `wanted` that there is, by its whole code or by its language: "es-MX" finds "es". */
export function matchLanguage(codes: readonly string[], wanted: readonly string[]) {
  const base = (code: string) => code.toLowerCase().split("-")[0];
  for (const want of wanted) {
    const found =
      codes.find((code) => code.toLowerCase() === want.toLowerCase()) ??
      codes.find((code) => base(code) === base(want));
    if (found) return found;
  }
  return codes[0]!;
}

/** What was chosen before, or the language of the browser. For a site without a server, and without an address for each language. */
export function useLanguage(codes: readonly string[], storageKey = "language") {
  const list = codes.join();
  // A page drawn in the browser starts in its language. A prerendered one starts as the server drew it, in the first
  // language, and changes after it takes over the page.
  const found = React.useSyncExternalStore(
    still,
    () => {
      const before = stored(storageKey);
      return matchLanguage(
        list.split(","),
        before ? [before, ...navigator.languages] : navigator.languages,
      );
    },
    () => list.split(",")[0]!,
  );
  const [chosen, setChosen] = React.useState<string | null>(null);
  const language = chosen !== null && codes.includes(chosen) ? chosen : found;
  // Before the page shows, so that it never says one language in another.
  React.useLayoutEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return [
    language,
    (code: string) => {
      store(storageKey, code);
      setChosen(code);
    },
  ] as const;
}

export type LanguageSwitchProps = Omit<React.ComponentProps<"nav">, "children"> & {
  languages: readonly Language[];
  value: string;
  onValueChange?: (code: string) => void;
  /** "quiet" is one more link of a footer or a menu: the other languages, by their name. "segmented" shows them all. */
  variant?: "quiet" | "segmented";
  /** Remembers the choice of a link there. */
  storageKey?: string;
};

/** The browser already chooses the language, so this goes where nobody has to look at it: the footer, or the options of an app. */
export function LanguageSwitch({
  languages,
  value,
  onValueChange,
  variant = "quiet",
  storageKey,
  className,
  style,
  "aria-label": label = "Language",
  ...props
}: LanguageSwitchProps) {
  const quiet = variant === "quiet";
  return (
    <nav
      {...props}
      data-slot="language-switch"
      data-variant={variant}
      aria-label={label}
      className={className}
      style={
        {
          ...style,
          "--count": languages.length,
          "--index": languages.findIndex(({ code }) => code === value),
        } as React.CSSProperties
      }
    >
      {(quiet ? languages.filter(({ code }) => code !== value) : languages).map((one, i) => {
        const { code, label: name, short, href } = one;
        // A quiet one turns into the language it leaves, so its place in the row is what stays.
        const key = quiet ? i : code;
        const shared = {
          lang: code,
          "data-name": "language",
          ...(quiet
            ? { children: name }
            : {
                "aria-label": name,
                title: name,
                children: short ?? code.slice(0, 2).toUpperCase(),
              }),
        };
        const choose = () => {
          if (storageKey) store(storageKey, code);
          if (code !== value) onValueChange?.(code);
        };
        return href ? (
          <a
            {...shared}
            key={key}
            href={href}
            hrefLang={code}
            aria-current={code === value ? "page" : undefined}
            onClick={choose}
          />
        ) : (
          <button
            {...shared}
            key={key}
            type="button"
            aria-pressed={quiet ? undefined : code === value}
            onClick={choose}
          />
        );
      })}
    </nav>
  );
}
