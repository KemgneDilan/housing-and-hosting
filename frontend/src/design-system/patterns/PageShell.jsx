import { useLocation } from "react-router-dom";
import { usePrefs } from "@/lib/prefs";
import { ThemeScope } from "@/theme/ThemeScope";
import { BottomNav, Navbar } from "./Navbar";
import { Footer } from "./Footer";

/** Gabarit commun. Les espaces de travail (compte, gestion, admin) n'ont pas de pied de page. */
export function PageShell({ platform, children }) {
  const { t } = usePrefs();
  const work = /^\/(compte|gestion|admin|paiement)/.test(useLocation().pathname);
  return (
    <ThemeScope platform={platform} className="bg-surface">
      <div data-shell className="flex min-h-dvh flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
        <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-control focus:bg-card focus:p-3 focus:text-ink">{t("Aller au contenu")}</a>
        <Navbar />
        <main id="contenu" className="flex-1">{children}</main>
        {!work && <Footer />}
        <BottomNav />
      </div>
    </ThemeScope>
  );
}
