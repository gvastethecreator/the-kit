import * as React from "react";
export type ControlSkin = "flat";
const ControlSkinContext = React.createContext<ControlSkin | undefined>(undefined);
export function ControlSkinProvider({
  skin,
  children,
}: {
  skin: ControlSkin;
  children?: React.ReactNode;
}) {
  return <ControlSkinContext.Provider value={skin}>{children}</ControlSkinContext.Provider>;
}
export function useProvidedControlSkin(skin?: ControlSkin): ControlSkin | undefined {
  const inherited = React.useContext(ControlSkinContext);
  return skin ?? inherited;
}
export function useControlSkin(skin?: ControlSkin): ControlSkin {
  const provided = useProvidedControlSkin(skin);
  return provided ?? "flat";
}
