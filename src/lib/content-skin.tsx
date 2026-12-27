import * as React from "react";
export type ContentSkin = "flat";
export const CONTENT_SKINS: readonly ContentSkin[] = ["flat"];
const ContentSkinContext = React.createContext<ContentSkin | undefined>(undefined);
export function ContentSkinProvider({
  skin,
  children,
}: {
  skin: ContentSkin;
  children?: React.ReactNode;
}) {
  return <ContentSkinContext.Provider value={skin}>{children}</ContentSkinContext.Provider>;
}
export function useContentSkin(skin?: ContentSkin): ContentSkin {
  const inherited = React.useContext(ContentSkinContext);
  return skin ?? inherited ?? "flat";
}
export function skinAttr(skin: ContentSkin): ContentSkin | undefined {
  return skin;
}
