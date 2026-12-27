"use client";
import "./direction.css";
import * as React from "react";
const Direction = React.createContext<"ltr" | "rtl">("ltr");
export function DirectionProvider({
  dir,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "dir"> & { dir: "ltr" | "rtl" }) {
  return (
    <Direction.Provider value={dir}>
      <div data-slot="direction" dir={dir} {...props}>
        {children}
      </div>
    </Direction.Provider>
  );
}
export function useDirection() {
  return React.useContext(Direction);
}
