/** Step through warm hues. The initial palette is neutral until the first activation. */
export function cycleAccent(root: HTMLElement = document.documentElement) {
  const current = Number(root.dataset.kitAccent ?? -1);
  const step = Number.isInteger(current) && current >= 0 ? (current + 47) % 109 : 77;
  root.dataset.kitAccent = String(step);
  root.style.setProperty("--kit-hue", String(300 + step));
}

export function resetAccent(root: HTMLElement = document.documentElement) {
  delete root.dataset.kitAccent;
  root.style.removeProperty("--kit-hue");
}
