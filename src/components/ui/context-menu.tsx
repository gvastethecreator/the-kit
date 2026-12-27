"use client";
import "./context-menu.css";
import type * as React from "react";
import { Menu } from "./menu";
export function ContextMenu(props: Omit<React.ComponentProps<typeof Menu>, "context">) {
  return <Menu {...props} context />;
}
export {
  MenuCheckboxItem as ContextMenuCheckboxItem,
  MenuContent as ContextMenuContent,
  MenuGroup as ContextMenuGroup,
  MenuItem as ContextMenuItem,
  MenuLabel as ContextMenuLabel,
  MenuRadioGroup as ContextMenuRadioGroup,
  MenuRadioItem as ContextMenuRadioItem,
  MenuSeparator as ContextMenuSeparator,
  MenuShortcut as ContextMenuShortcut,
  MenuSub as ContextMenuSub,
  MenuSubContent as ContextMenuSubContent,
  MenuSubTrigger as ContextMenuSubTrigger,
  MenuTrigger as ContextMenuTrigger,
} from "./menu";
