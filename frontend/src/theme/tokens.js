// ============================================================
//  Système de thèmes — contrat des tokens.
//  Chaque plateforme fournit un `ThemeTokens` ; <ThemeScope> les
//  convertit en variables CSS (--hh-*) que Tailwind expose en
//  utilitaires (bg-primary, text-ink, font-display, rounded-card…).
//  Les composants ne connaissent QUE ces utilitaires, jamais une couleur.
// ============================================================

const VAR_MAP = {
  primary: "--hh-primary",
  primaryHover: "--hh-primary-hover",
  onPrimary: "--hh-on-primary",
  accent: "--hh-accent",
  onAccent: "--hh-on-accent",
  surface: "--hh-surface",
  surfaceAlt: "--hh-surface-alt",
  card: "--hh-card",
  ink: "--hh-ink",
  muted: "--hh-muted",
  line: "--hh-line",
  heroOverlay: "--hh-hero-overlay",
  fontDisplay: "--hh-font-display",
  radiusCard: "--hh-radius-card",
  radiusControl: "--hh-radius-control",
};

/** Convertit des tokens en variables CSS applicables via `style`. */
export function themeToCssVars(theme) {
  const vars = {};
  for (const key of Object.keys(VAR_MAP)) {
    vars[VAR_MAP[key]] = theme[key];
  }
  return vars;
}

/** Version sombre d'un thème : mêmes marques, fonds sombres. */
export function darken(theme) {
  return {
    ...theme,
    surface: "#14161B", surfaceAlt: "#1C1F26", card: "#22262F", ink: "#F3F4F6", muted: "#A9B0BC", line: "#343945",
    ...theme.dark,
  };
}

/** Thème « parapluie » de Housing and Hosting (landing page, compte, connexion). */
export const hubTheme = {
  primary: "#1E2A47",
  primaryHover: "#121A2E",
  onPrimary: "#FFFFFF",
  accent: "#E07A5F",
  onAccent: "#FFFFFF",
  surface: "#FAF8F5",
  surfaceAlt: "#F1ECE4",
  card: "#FFFFFF",
  ink: "#1B1F2A",
  muted: "#5F6675",
  line: "#E4DED4",
  heroOverlay:
    "linear-gradient(180deg, rgba(18,26,46,.55) 0%, rgba(18,26,46,.75) 100%)",
  fontDisplay: "'Fraunces', Georgia, serif",
  radiusCard: "1.25rem",
  radiusControl: "0.75rem",
  dark: { primary: "#8FA6E8", primaryHover: "#A9BBF0", onPrimary: "#121A2E" },
};
