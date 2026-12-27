let region: HTMLElement | null = null;
let pending = 0;

const VISUALLY_HIDDEN: Partial<CSSStyleDeclaration> = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
};

export function liveRegion(slot: string, politeness: "polite" | "assertive") {
  const found = document.querySelector<HTMLElement>(
    `[data-slot="${slot}"][aria-live="${politeness}"]`,
  );
  if (found) return found;
  const element = document.createElement("div");
  element.setAttribute("role", politeness === "assertive" ? "alert" : "status");
  element.setAttribute("aria-live", politeness);
  element.setAttribute("aria-atomic", "true");
  element.dataset.slot = slot;
  Object.assign(element.style, VISUALLY_HIDDEN);
  document.body.append(element);
  return element;
}

function getRegion() {
  if (region?.isConnected) return region;
  region = liveRegion("app-announcer", "polite");
  return region;
}

export function mountAnnouncers() {
  if (typeof document === "undefined" || !document.body) return;
  getRegion();
  liveRegion("button-announcer", "polite");
  liveRegion("button-announcer", "assertive");
}

export function announce(message: string) {
  if (typeof document === "undefined" || !message) return;
  const target = getRegion();
  target.textContent = "";
  window.clearTimeout(pending);
  pending = window.setTimeout(() => {
    target.textContent = message;
  }, 40);
}
