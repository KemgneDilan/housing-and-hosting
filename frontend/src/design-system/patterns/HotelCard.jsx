import { Link } from "react-router-dom";
import { usePrefs } from "@/lib/prefs";
import { Price, Rating } from "@/design-system/ui/primitives";
import { Icon } from "@/design-system/ui/Icon";

export function HotelCard({ hotel, query = "" }) {
  const { t } = usePrefs();
  return (
    <Link to={`/hotelhub/hotels/${hotel.id}${query}`} className="group flex flex-col overflow-hidden rounded-card border border-line bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
      <img src={hotel.images[0]} alt={hotel.name} loading="lazy" className="aspect-[4/3] w-full bg-surface-alt object-cover" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-3"><h3 className="font-display text-xl font-semibold text-ink">{hotel.name}</h3><Rating value={hotel.rating} /></div>
        <p className="flex items-center gap-1 text-sm text-muted"><Icon name="pin" size={14} />{hotel.address}</p>
        <p className="line-clamp-2 text-sm text-muted">{hotel.description}</p>
        <div className="mt-auto flex items-center justify-between border-t border-line pt-3 text-sm text-muted">
          <span>{t("{n} chambre(s)", { n: hotel.rooms })}</span>
          {hotel.fromPrice !== null && <Price amount={hotel.fromPrice} unit={t("nuit")} />}
        </div>
      </div>
    </Link>
  );
}
