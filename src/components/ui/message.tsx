"use client";
import "./message.css";
import type * as React from "react";
export const Message = (p: React.ComponentProps<"article">) => (
  <article data-slot="message" {...p} />
);
export const MessageHeader = (p: React.ComponentProps<"div">) => (
  <div data-slot="message-header" {...p} />
);
export const MessageFooter = (p: React.ComponentProps<"div">) => (
  <div data-slot="message-footer" {...p} />
);
export const MessageAvatar = (p: React.ComponentProps<"div">) => (
  <div data-slot="message-avatar" {...p} />
);
export const MessageContent = (p: React.ComponentProps<"div">) => (
  <div data-slot="message-content" {...p} />
);
export const MessageActions = (p: React.ComponentProps<"div">) => (
  <div data-slot="message-actions" {...p} />
);
