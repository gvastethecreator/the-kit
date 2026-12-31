"use client";
import "./command-dialog.css";
import * as React from "react";
import { Command, type CommandProps } from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type ContentProps = React.ComponentProps<typeof DialogContent>;
/** Command in a dialog, for a palette that opens with a key. Its top does not move while the list gets shorter. */
export function CommandDialog({
  title = "Command palette",
  description = "Search for a command to run.",
  commandProps,
  className,
  children,
  showCloseButton = false,
  initialFocus,
  finalFocus,
  variant,
  placement,
  backdrop,
  skin,
  animationEngine,
  motion,
  ...props
}: Omit<React.ComponentProps<typeof Dialog>, "children"> &
  Pick<
    ContentProps,
    "showCloseButton" | "initialFocus" | "finalFocus" | "variant" | "placement" | "backdrop"
  > &
  Pick<CommandProps, "skin" | "animationEngine" | "motion"> & {
    /** For a screen reader. Nobody sees them. */
    title?: string;
    description?: string;
    className?: string;
    commandProps?: CommandProps;
    children?: React.ReactNode;
  }) {
  return (
    <Dialog {...props}>
      <DialogContent
        data-command-dialog=""
        className={cn("gap-0 overflow-hidden p-0", className)}
        showCloseButton={showCloseButton}
        initialFocus={initialFocus}
        finalFocus={finalFocus}
        variant={variant}
        placement={placement}
        backdrop={backdrop}
        motion={motion}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Command skin={skin} animationEngine={animationEngine} motion={motion} {...commandProps}>
          {children}
        </Command>
      </DialogContent>
    </Dialog>
  );
}
