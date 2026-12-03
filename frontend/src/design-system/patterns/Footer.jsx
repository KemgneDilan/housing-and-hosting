import { Link } from "react-router-dom";
import { PLATFORMS, PLATFORM_IDS } from "@/config/platforms";
import { usePrefs } from "@/lib/prefs";
import { Container } from "@/design-system/ui/primitives";

export function Footer() {
  const { t } = usePrefs();
  const col = (title, links) => (
    <div>
      <p className="mb-3 text-xs font-semibold tracking-widest uppercase opacity-70">{t(title)}</p>
      <ul className="text-sm">{links.map(([h, l]) => <li key={h + l}><Link to={h} className="inline-flex min-h-9 items-center opacity-90 hover:underline">{t(l)}</Link></li>)}</ul>
    </div>
  );
  return (
    <footer className="bg-[#171c2b] text-white">
      <Container className="grid grid-cols-2 gap-8 py-8 sm:py-12 lg:grid-cols-4">
        <div className="col-span-2 lg:col-span-1"><p className="font-display text-2xl">Housing and Hosting</p><p className="mt-3 text-sm opacity-80">{t("Hôtels, maisons et chambres d'hôtes au Cameroun, avec un seul compte.")}</p></div>
        {col("Services", PLATFORM_IDS.map((id) => [`/${id}`, PLATFORMS[id].name]))}
        {col("Découvrir", [["/destinations", "Destinations"], ["/hotelhub/hotels", "Hôtels"], ["/devenir-hote", "Devenir hôte"]])}
        {col("Aide", [["/hotelhub/a-propos", "À propos"], ["/hotelhub/contact", "Contact"], ["/compte", "Mon compte"]])}
      </Container>
      <p className="border-t border-white/10 py-5 text-center text-xs opacity-70">© {new Date().getFullYear()} Housing and Hosting — Projet Réseau</p>
    </footer>
  );
}
