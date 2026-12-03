// Landing page Housing and Hosting : présentation de la plateforme unificatrice
// + vitrine de chaque service, avec redirection « Découvrir en détail ».
import { Link } from "react-router-dom";
import { PLATFORMS, PLATFORM_IDS } from "@/config/platforms";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/services/api";
import { usePrefs } from "@/lib/prefs";
import { PageShell } from "@/design-system/patterns/PageShell";
import { Hero } from "@/design-system/patterns/Hero";
import { PlatformShowcase } from "@/design-system/patterns/PlatformShowcase";
import { ThemeScope } from "@/theme/ThemeScope";
import { Button } from "@/design-system/ui/Button";
import { Icon } from "@/design-system/ui/Icon";
import { Section } from "@/design-system/ui/primitives";

const STEPS = [
  {
    icon: "compass",
    title: "Explorez librement",
    text: "Parcourez hôtels, maisons et chambres d'hôtes sans créer de compte.",
  },
  {
    icon: "user",
    title: "Un seul compte",
    text: "Identifiez-vous une fois, au moment de réserver : vous l'êtes partout.",
  },
  {
    icon: "repeat",
    title: "Passez d'un service à l'autre",
    text: "Vos réservations des trois services sont réunies dans votre espace.",
  },
];

export default function HomePage() {
  const { t } = usePrefs();
  const { data, error } = useAsync(
    () => Promise.all(PLATFORM_IDS.map((id) => api.get("/offers", { platform: id, featured: true, limit: 3 }))),
    "home",
  );
  return (
    <PageShell>
      <Hero
        variant="centered"
        eyebrow={t("Hôtels · Maisons · Chambres d'hôtes")}
        title={t("Trouvez où dormir au Cameroun, quel que soit votre séjour")}
        subtitle={t("Trois façons de se loger, une seule plateforme , un seul compte.")}
        image="https://images.unsplash.com/photo-1610987067555-2947ed187d8b?w=1800&auto=format&fit=crop&q=80"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {PLATFORM_IDS.map((id) => (
            <ThemeScope key={id} platform={id}>
              <Link
                to={`/${id}`}
                className="group flex items-center gap-3 rounded-card bg-card/95 p-4 text-left shadow-lg transition hover:-translate-y-0.5"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-control bg-primary text-on-primary">
                  <Icon name={PLATFORMS[id].logo} size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-lg font-semibold text-ink">
                    {PLATFORMS[id].name}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {t(PLATFORMS[id].hero.eyebrow)}
                  </span>
                </span>
                <Icon
                  name="arrow-right"
                  className="ml-auto text-primary transition group-hover:translate-x-0.5"
                />
              </Link>
            </ThemeScope>
          ))}
        </div>
      </Hero>

      <Section
        eyebrow={t("Comment ça marche")}
        title={t("Une plateforme, trois services")}
        subtitle={t("Chaque service garde son univers et ses offres ; votre compte, vos réservations et votre expérience restent les mêmes.")}
      >
        <ol className="grid gap-6 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className="rounded-card border border-line bg-card p-6"
            >
              <span className="mb-4 flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-primary text-on-primary">
                  <Icon name={s.icon} />
                </span>
                <span className="font-display text-3xl text-line">
                  0{i + 1}
                </span>
              </span>
              <p className="font-semibold text-ink">{t(s.title)}</p>
              <p className="mt-1.5 text-sm text-muted">{t(s.text)}</p>
            </li>
          ))}
        </ol>
      </Section>

      {PLATFORM_IDS.map((id, i) => (
        <PlatformShowcase
          key={id}
          index={i}
          platform={PLATFORMS[id]}
          count={data?.[i].total}
          offers={data?.[i].items}
          error={error}
        />
      ))}

      <section className="bg-primary py-16 text-on-primary">
        <div className="mx-auto flex max-w-3xl flex-col items-center px-4 text-center">
          <h2 className="font-display text-3xl sm:text-4xl">{t("Prêt à partir ?")}</h2>
          <p className="mt-3 opacity-80">{t("Créez votre compte en une minute : il vous donne accès aux trois services.")}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/connexion?mode=register" variant="accent" size="lg">{t("Créer mon compte")}</Button>
            <Button href="#hotelhub" variant="light" size="lg">{t("Voir les offres")}</Button>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
