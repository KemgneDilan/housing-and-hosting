import { useRequiredPlatform } from "@/theme/ThemeScope";
import { api } from "@/services/api";
import { usePrefs } from "@/lib/prefs";
import { useAsync } from "@/hooks/useAsync";
import { Hero } from "@/design-system/patterns/Hero";
import { SearchBar } from "@/design-system/patterns/SearchBar";
import { OfferGrid } from "@/design-system/patterns/OfferCard";
import { HotelCard } from "@/design-system/patterns/HotelCard";
import { FeatureGrid } from "@/design-system/patterns/FeatureGrid";
import { OtherPlatforms } from "@/design-system/patterns/OtherPlatforms";
import { Button } from "@/design-system/ui/Button";
import { Alert, Section } from "@/design-system/ui/primitives";
import { TESTIMONIALS } from "@/config/content";

export default function PlatformHomePage() {
  const p = useRequiredPlatform();
  const { t } = usePrefs();
  const { data, error } = useAsync(() => Promise.all([api.get("/offers", { platform: p.id, limit: 100 }), p.id === "hotelhub" ? api.get("/hotels") : null]), p.id);
  const [offers, hotels] = data ?? [];
  const top = offers && [...offers.items].sort((a, b) => b.featured - a.featured || b.rating - a.rating);
  const stories = offers?.items.filter((o) => o.extras.length).slice(0, 3) ?? [];
  return (
    <>
      <Hero variant={p.hero.variant} eyebrow={t(p.hero.eyebrow)} title={t(p.hero.title)} subtitle={t(p.hero.subtitle)} image={p.hero.image}><SearchBar cities={offers?.facets.cities ?? []} /></Hero>
      <Section alt eyebrow={t("Pourquoi {name}", { name: p.name })} title={t(p.tagline)} subtitle={t(p.pitch)}><FeatureGrid features={p.features} /></Section>
      {error && <Section><Alert>{t(error.message)}</Alert></Section>}
      {hotels && <Section eyebrow={t("Nos hôtels")} title={t("Les hôtels les mieux notés")} action={<Button href="/hotelhub/hotels" variant="outline">{t("Tous les hôtels")}</Button>}><div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{hotels.hotels.slice(0, 3).map((h) => <HotelCard key={h.id} hotel={h} />)}</div></Section>}
      <Section eyebrow={t("Sélection")} title={t("Nos coups de cœur")} action={<Button href={`/${p.id}/offres`} variant="outline" iconRight="arrow-right">{t("Tout voir")}</Button>}><OfferGrid offers={top?.slice(0, 6)} /></Section>
      {p.id === "room-renting" && stories.length > 0 && (
        <Section alt eyebrow={t("Expériences")} title={t("Ce que vos hôtes vous offrent")} subtitle={t("Des moments à partager, proposés gratuitement par les familles qui vous accueillent.")}>
          <div className="grid gap-6 md:grid-cols-3">{stories.map((o) => <a key={o.id} href={`/${p.id}/offres/${o.id}`} className="overflow-hidden rounded-card border border-line bg-card"><img src={o.images[0]} alt="" loading="lazy" className="aspect-video w-full object-cover" /><div className="p-5"><p className="font-semibold text-ink">{o.extras[0].title}</p><p className="mt-1 text-sm text-muted">{o.extras[0].description}</p><p className="mt-2 text-xs text-accent">{o.host} · {o.city}</p></div></a>)}</div>
        </Section>
      )}
      <Section eyebrow={t("Témoignages")} title={t("Ils ont aimé leur séjour")}>
        <div className="grid gap-6 md:grid-cols-3">{TESTIMONIALS[p.id].map((x) => <figure key={x.name} className="rounded-card border border-line bg-card p-6"><blockquote className="text-sm text-ink">« {t(x.text)} »</blockquote><figcaption className="mt-4 text-sm font-semibold text-ink">{x.name}<span className="block font-normal text-muted">{x.city}</span></figcaption></figure>)}</div>
      </Section>
      <OtherPlatforms current={p.id} />
    </>
  );
}
