import { usePrefs } from "@/lib/prefs";
// Présentation publicitaire d'une sous-plateforme (landing page).
// Le bloc entier est rendu dans le thème de la plateforme présentée.
import { ThemeScope } from "@/theme/ThemeScope";
import { Button } from "@/design-system/ui/Button";
import { Alert, Container } from "@/design-system/ui/primitives";
import { Icon } from "@/design-system/ui/Icon";
import { FeatureGrid } from "./FeatureGrid";
import { OfferGrid } from "./OfferCard";

export function PlatformShowcase({ platform, offers, count, index, error }) {
  const { t } = usePrefs();
  return (
    <ThemeScope
      platform={platform.id}
      as="section"
      className="border-t border-line"
    >
      <div
        id={platform.id}
        className="scroll-mt-16 bg-surface-alt py-16 sm:py-24"
      >
        <Container>
          <div
            className={`mb-12 grid items-center gap-10 lg:grid-cols-2 ${index % 2 ? "lg:[&>*:first-child]:order-2" : ""}`}
          >
            <div>
              <p className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-[0.2em] text-accent uppercase">
                <span className="grid size-7 place-items-center rounded-control bg-primary text-on-primary">
                  <Icon name={platform.logo} size={15} />
                </span>
                {t(platform.hero.eyebrow)}
              </p>
              <h2 className="font-display text-4xl leading-tight font-semibold text-primary sm:text-5xl">
                {platform.name}
              </h2>
              <p className="mt-3 font-display text-xl text-ink">
                {t(platform.tagline)}
              </p>
              <p className="mt-4 text-muted">{t(platform.pitch)}</p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button
                  href={`/${platform.id}`}
                  size="lg"
                  iconRight="arrow-right"
                >{t("Découvrir en détail")}</Button>
                <Button
                  href={`/${platform.id}/offres`}
                  variant="outline"
                  size="lg"
                >
                  {count ?? ""} {t(platform.offerNoun.plural)}
                </Button>
              </div>
            </div>
            <img
              src={platform.hero.image}
              alt=""
              loading="lazy"
              className="aspect-[16/10] w-full rounded-card object-cover shadow-lg"
            />
          </div>
          <div className="mb-12">
            <FeatureGrid features={platform.features} />
          </div>
          {error ? <Alert>{t(error.message)}</Alert> : <OfferGrid offers={offers} />}
        </Container>
      </div>
    </ThemeScope>
  );
}
