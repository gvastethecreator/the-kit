import * as React from "react";
export const PortalContainerContext = React.createContext<HTMLElement | null | undefined>(
  undefined,
);
export function usePortalContainer() {
  return React.useContext(PortalContainerContext);
}
