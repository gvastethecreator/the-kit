import * as React from "react";
/**
 * `flat` is the look of the-kit. The others are the ones of an instrument: `instrument` is machined and lit from above,
 * `hardware` is heavier, `neon` is drawn with light and `minimal` with a line. A piece without one of them stays flat.
 */
export type ControlSkin = "flat" | "instrument" | "hardware" | "neon" | "minimal";
const ControlSkinContext = React.createContext<ControlSkin | undefined>(undefined);
/** The skin of everything inside. The `skin` of a piece wins. */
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
