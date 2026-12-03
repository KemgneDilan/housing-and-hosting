import { Link } from "react-router-dom";
import { PLATFORMS, PLATFORM_IDS } from "@/config/platforms";
import { usePrefs } from "@/lib/prefs";
import { ThemeScope } from "@/theme/ThemeScope";
import { Section } from "@/design-system/ui/primitives";

export function OtherPlatforms({ current }) {
  const { t } = usePrefs();
  return (
    <Section alt eyebrow="Housing and Hosting" title={t("Envie d'un autre type de séjour ?")} subtitle={t("Votre compte fonctionne aussi sur nos autres services : pas besoin de vous reconnecter.")}>
      <div className="grid gap-5 sm:grid-cols-2">
        {PLATFORM_IDS.filter((id) => id !== current).map((id) => (
          <ThemeScope key={id} platform={id}>
            <Link to={`/${id}`} className="group relative flex h-56 items-end overflow-hidden rounded-card">
              <img src={PLATFORMS[id].hero.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 to-black/20" />
              <div className="relative p-6 text-white"><p className="font-display text-3xl font-semibold">{PLATFORMS[id].name}</p><p className="mt-1 text-sm text-white/90">{t(PLATFORMS[id].tagline)}</p></div>
            </Link>
          </ThemeScope>
        ))}
      </div>
    </Section>
  );
}
