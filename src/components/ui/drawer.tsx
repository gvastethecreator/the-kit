"use client";
import "./drawer.css";
import type * as React from "react";
import { Sheet, SheetContent } from "./sheet";
export {
  SheetTrigger as DrawerTrigger,
  SheetClose as DrawerClose,
  SheetHeader as DrawerHeader,
  SheetFooter as DrawerFooter,
  SheetTitle as DrawerTitle,
  SheetDescription as DrawerDescription,
} from "./sheet";
export function Drawer({ side = "bottom", ...props }: React.ComponentProps<typeof Sheet>) {
  return <Sheet side={side} {...props} />;
}
export function DrawerContent({ children, ...p }: React.ComponentProps<typeof SheetContent>) {
  return (
    <SheetContent data-name="drawer-content" {...p}>
      {children}
    </SheetContent>
  );
}
