// ============================================================
//  <ThemeScope> : applique un thème à tout son sous-arbre via des
//  variables CSS, et expose la plateforme courante par contexte.
//  Les thèmes sont imbriquables (ex. : une carte HotelHub affichée
//  dans « Mon compte » garde ses couleurs HotelHub).
// ============================================================

import { createContext, useContext } from "react";
import { getPlatform } from "@/config/platforms";
import { cn } from "@shared/format.js";
import { usePrefs } from "@/lib/prefs";
import { darken, hubTheme, themeToCssVars } from "./tokens";

const PlatformContext = createContext(null);

export function ThemeScope({ platform, as: Tag = "div", className, children }) {
  const config = platform ? getPlatform(platform) : null;
  const { dark } = usePrefs();
  const theme = config?.theme ?? hubTheme;
  return (
    <PlatformContext.Provider value={config}>
      <Tag
        data-platform={platform ?? "hub"}
        style={themeToCssVars(dark ? darken(theme) : theme)}
        className={cn("text-ink", className)}
      >
        {children}
      </Tag>
    </PlatformContext.Provider>
  );
}

/** Plateforme courante (null sur les pages communes : accueil, compte, connexion). */
export function usePlatform() {
  return useContext(PlatformContext);
}

/** Variante stricte pour les composants qui n'ont de sens que dans une sous-plateforme. */
export function useRequiredPlatform() {
  const p = useContext(PlatformContext);
  if (!p)
    throw new Error(
      "useRequiredPlatform doit être utilisé dans <ThemeScope platform=…>",
    );
  return p;
}
