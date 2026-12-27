export const nativePopoverResetClass = "m-0 border-0 p-0 text-inherit overflow-visible";
export const floatingAnimatedPanelClass = [
  "origin-(--transform-origin)",
  "data-[entry=css]:transition-[opacity,translate,scale] data-[entry=css]:not-data-ending-style:duration-(--motion-spring-duration) data-[entry=css]:not-data-ending-style:ease-(--motion-spring)",
  "data-[entry=css]:data-starting-style:scale-(--motion-enter-scale) data-[entry=css]:data-starting-style:opacity-0",
  "data-[entry=css]:data-[side=bottom]:data-starting-style:-translate-y-(--motion-enter-distance) data-[entry=css]:data-[side=top]:data-starting-style:translate-y-(--motion-enter-distance) data-[entry=css]:data-[side=left]:data-starting-style:translate-x-(--motion-enter-distance) data-[entry=css]:data-[side=right]:data-starting-style:-translate-x-(--motion-enter-distance)",
  "data-ending-style:scale-[calc(1-(1-var(--motion-enter-scale))*2/3)]! data-ending-style:opacity-0! data-ending-style:transition-[opacity,translate,scale]! data-ending-style:duration-(--motion-duration-fast) data-ending-style:ease-(--motion-ease-out)",
  "data-[entry=instant]:transition-none! data-[entry=instant]:data-starting-style:translate-none data-[entry=instant]:data-starting-style:scale-100 data-[entry=instant]:data-starting-style:opacity-100",
  "motion-reduce:transition-none! motion-reduce:data-starting-style:translate-none motion-reduce:data-starting-style:scale-100 motion-reduce:data-starting-style:opacity-100",
].join(" ");
export const floatingPopupClass =
  "surface-floating rounded-popup border border-(--floating-border) text-popover-foreground outline-none";
export const floatingScrollClass =
  "max-h-(--available-height) max-w-(--available-width) overflow-x-hidden overflow-y-auto overscroll-contain";
export const panelTextClass =
  "[&>p:first-child:not(.type-trim)]:[text-box:trim-start_cap_alphabetic] [&>p:last-child:not(.type-trim)]:[text-box:trim-end_cap_alphabetic] [&>p:only-child:not(.type-trim)]:[text-box:trim-both_cap_alphabetic]!";
export const overlayCloseClass =
  "absolute flex items-center justify-center rounded-md text-muted-foreground outline-none transition-[color,background-color] duration-(--motion-duration-fast) ease-(--motion-ease-out) hover:bg-foreground/8 hover:text-foreground focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-focus-ring focus-visible:outline-solid active:bg-foreground/12 [&_svg]:size-4";
export const floatingHoverClass = "data-highlighted:bg-foreground/8";
export const floatingPressClass = "active:press-veil";
const itemBase = `relative flex min-h-(--row-height) cursor-default items-center gap-2 text-sm rounded-[calc(var(--radius-popup)-(--spacing(1)))] outline-none select-none transition-[background-color,color] duration-(--motion-duration-fast) ease-(--motion-ease-out) ${floatingHoverClass} data-highlighted:text-foreground ${floatingPressClass} data-disabled:pointer-events-none data-disabled:opacity-(--disabled-opacity) [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4`;
export const floatingMenuItemClass = `${itemBase} px-2 py-1 data-inset:ps-8 [&_svg:not([class*='text-'])]:text-muted-foreground`;
export const floatingDestructiveItemClass =
  "data-[variant=destructive]:text-destructive-text data-[variant=destructive]:[--veil-ink:var(--destructive)] data-[variant=destructive]:data-highlighted:bg-destructive/12 data-[variant=destructive]:data-highlighted:text-destructive-text data-[variant=destructive]:*:[svg]:text-destructive-text!";
export const floatingSelectableItemClass = `${itemBase} py-1 ps-8 pe-2`;
export const floatingSubTriggerClass = `${floatingMenuItemClass} data-open:bg-foreground/8`;
export const floatingLabelClass =
  "px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground data-inset:ps-8";
export type FloatingSeparatorOption = {
  orientation?: "horizontal" | "vertical";
};
export const floatingSeparatorClass = (
  orientation: FloatingSeparatorOption["orientation"] = "horizontal",
) =>
  orientation === "vertical"
    ? "mx-1 -my-1 w-(--border-size) shrink-0 self-stretch"
    : "-mx-1 my-1 h-(--border-size)";
