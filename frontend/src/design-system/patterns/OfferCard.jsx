// Carte d'offre unique pour les trois services.
import { Link } from "react-router-dom";
import { getPlatform } from "@/config/platforms";
import { useAuth } from "@/hooks/auth";
import { usePrefs } from "@/lib/prefs";
import { Badge, Price, Rating, Skeleton } from "@/design-system/ui/primitives";
import { Icon } from "@/design-system/ui/Icon";

export function FavoriteButton({ id, className = "" }) {
  const { favorites, toggleFavorite } = useAuth();
  const { t } = usePrefs();
  const on = favorites.has(id);
  return (
    <button type="button" aria-pressed={on} aria-label={t(on ? "Retirer des favoris" : "Ajouter aux favoris")} onClick={() => toggleFavorite(id)} className={`grid size-11 place-items-center rounded-full bg-white/90 text-slate-700 shadow ${className}`}>
      <Icon name="heart" className={on ? "fill-red-500 text-red-500" : ""} />
    </button>
  );
}
/** Quartier et ville, sans répéter la ville. */
export const place = (o) => (o.district?.includes(o.city) ? o.district : [o.district, o.city].filter(Boolean).join(", "));
export function OfferFacts({ offer, light }) {
  const { t } = usePrefs();
  const facts = [["users", `${offer.capacity} ${t("pers.")}`], offer.bedrooms && ["bed-double", `${offer.bedrooms} ${t("ch.")}`], offer.surface && ["surface", `${offer.surface} m²`], offer.distance != null && ["pin", `${offer.distance} km`]].filter(Boolean);
  return <ul className={`flex flex-wrap gap-x-3 gap-y-1 text-xs ${light ? "text-white/85" : "text-muted"}`}>{facts.map(([i, l]) => <li key={i} className="inline-flex items-center gap-1"><Icon name={i} size={13} />{l}</li>)}</ul>;
}
export function OfferCard({ offer }) {
  const p = getPlatform(offer.platform);
  const { t } = usePrefs();
  const href = `/${offer.platform}/offres/${offer.id}`;
  const where = place(offer);
  const badges = (
    <>
      {offer.affinity > 0 && <Badge tone="accent" icon="sparkles">{t("{n} % d'affinité", { n: offer.affinity })}</Badge>}
      {offer.featured && !(offer.affinity > 0) && <Badge tone="accent" icon="sparkles">{t("Coup de cœur")}</Badge>}
    </>
  );
  // Sans prix : on met en avant ce que le séjour apporte.
  const plus = offer.extras[0]?.title ?? offer.features[0] ?? offer.amenities[0];
  const bottom = offer.price !== null ? <Price amount={offer.price} unit={t("nuit")} /> : plus ? <span className="inline-flex items-center gap-1.5 text-sm font-medium"><Icon name="check" size={15} />{t(plus)}</span> : null;

  if (p.cardVariant === "overlay")
    return (
      <article className="group relative aspect-[4/3.6] overflow-hidden sm:aspect-[4/5] rounded-card bg-surface-alt shadow-sm">
        <Link to={href} className="block h-full">
          <img src={offer.images[0]} alt={offer.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
          <div className="absolute top-3 left-3 flex flex-wrap gap-2">{badges}</div>
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-4 text-white sm:gap-2 sm:p-5">
            <Rating value={offer.rating} reviews={offer.reviews} light />
            <h3 className="font-display text-xl leading-snug font-semibold">{offer.title}</h3>
            <p className="flex items-center gap-1 text-sm text-white/80"><Icon name="pin" size={14} />{where} · {t("chez {name}", { name: offer.host })}</p>
            <OfferFacts offer={offer} light />
            {bottom}
          </div>
        </Link>
        <FavoriteButton id={offer.id} className="absolute top-3 right-3" />
      </article>
    );
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-card border border-line bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
      <Link to={href} className="flex flex-1 flex-col">
        <div className="relative aspect-[4/3] overflow-hidden bg-surface-alt">
          <img src={offer.images[0]} alt={offer.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          <div className="absolute top-3 left-3 flex flex-wrap gap-2 pr-14"><Badge tone="glass">{t(offer.category)}</Badge>{badges}</div>
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4">
          <div className="flex items-start justify-between gap-3"><p className="text-xs font-medium tracking-wide text-accent uppercase">{offer.host}</p><Rating value={offer.rating} /></div>
          <h3 className="font-display text-xl leading-snug font-semibold text-ink group-hover:text-primary">{offer.title}</h3>
          <p className="flex items-center gap-1 text-sm text-muted"><Icon name="pin" size={14} />{where}</p>
          <OfferFacts offer={offer} />
          <div className="mt-auto border-t border-line pt-3 text-ink">{bottom}</div>
        </div>
      </Link>
      <FavoriteButton id={offer.id} className="absolute top-3 right-3" />
    </article>
  );
}
export function OfferGrid({ offers }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
      {offers ? offers.map((o) => <OfferCard key={o.id} offer={o} />) : [0, 1, 2].map((i) => <Skeleton key={i} className="aspect-[4/3.6] sm:aspect-[4/5]" />)}
    </div>
  );
}
