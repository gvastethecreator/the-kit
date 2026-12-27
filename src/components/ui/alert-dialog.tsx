"use client";
import "./alert-dialog.css";
import type * as React from "react";
import { AlertDialogContent as Content, AlertDialogBackdrop } from "@ui-sdk/react/alert-dialog";
export {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogClose as AlertDialogCancel,
  AlertDialogClose as AlertDialogAction,
  AlertDialogBackdrop as AlertDialogOverlay,
} from "@ui-sdk/react/alert-dialog";
export function AlertDialogContent({ children, ...p }: React.ComponentProps<typeof Content>) {
  return (
    <>
      <AlertDialogBackdrop data-name="alert-scrim" />
      <Content data-name="alert-confirm" {...p}>
        {children}
      </Content>
    </>
  );
}
export function AlertDialogHeader(p: React.ComponentProps<"div">) {
  return <div data-slot="alert-dialog-header" {...p} />;
}
export function AlertDialogFooter(p: React.ComponentProps<"div">) {
  return <div data-slot="alert-dialog-footer" {...p} />;
}
