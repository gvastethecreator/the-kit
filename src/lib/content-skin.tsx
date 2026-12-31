import * as React from "react";
import { useProvidedControlSkin } from "@/lib/control-skin";
/** What a piece without other looks accepts. */
export type ContentSkin = "flat";
/**
 * The looks of a piece that holds content. `flat` is the one of the-kit. `instrument` is a panel lit from above,
 * `editorial` is print, `glass` is frosted and `console` is dense.
 */
export type SurfaceSkin = ContentSkin | "instrument" | "editorial" | "glass" | "console";
export const CONTENT_SKINS: readonly ContentSkin[] = ["flat"];
export const SURFACE_SKINS: readonly SurfaceSkin[] = [
  "flat",
  "instrument",
  "editorial",
  "glass",
  "console",
];
const ContentSkinContext = React.createContext<SurfaceSkin | undefined>(undefined);
/** The skin of the content inside. The `skin` of a piece wins, and a piece without that look stays flat. */
export function ContentSkinProvider({
  skin,
  children,
}: {
  skin: SurfaceSkin;
  children?: React.ReactNode;
}) {
  return <ContentSkinContext.Provider value={skin}>{children}</ContentSkinContext.Provider>;
}
export function useContentSkin(skin?: ContentSkin): ContentSkin {
  return skin ?? "flat";
}
/** Its own, or the one of the content around it, or `instrument` among controls that are instruments. */
export function useSurfaceSkin(skin?: SurfaceSkin): SurfaceSkin {
  const content = React.useContext(ContentSkinContext);
  const control = useProvidedControlSkin();
  return skin ?? content ?? (control === "instrument" ? control : "flat");
}
export function skinAttr(skin: ContentSkin): ContentSkin | undefined {
  return skin;
}
