import { type ClassValue, clsx } from "clsx";
import { createTailwindMerge, getDefaultConfig } from "tailwind-merge";
const twMerge = createTailwindMerge(() => {
  const config = getDefaultConfig();
  return { ...config, theme: { ...config.theme, text: [...config.theme.text, "2xs", "ui", "md"] } };
});
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
