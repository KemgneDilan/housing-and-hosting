import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, query } from "@/services/api";
import { addDays, toISODate } from "@shared/format.js";
import { usePrefs } from "@/lib/prefs";
import { useAuth } from "@/hooks/auth";
import { useAsync } from "@/hooks/useAsync";
import { useRequiredPlatform } from "@/theme/ThemeScope";
import { Gallery } from "@/design-system/patterns/Gallery";
import { HotelCard } from "@/design-system/patterns/HotelCard";
import { MapView } from "@/design-system/patterns/MapView";
import { ReviewList } from "@/design-system/patterns/Reviews";
import { BookingWidget } from "@/design-system/patterns/BookingWidget";
import { Conversation } from "@/design-system/patterns/Chat";
import { Modal } from "@/design-system/ui/Modal";
import { Input, Select } from "@/design-system/ui/Form";
import { Alert, Badge, Card, Container, EmptyState, Price, Rating, Skeleton } from "@/design-system/ui/primitives";
import { Button } from "@/design-system/ui/Button";
import { Icon } from "@/design-system/ui/Icon";
import { NotFound } from "./NotFoundPage";
import { H2 } from "./OfferPage";

export function HotelsPage() {
  const p = useRequiredPlatform();
  const { t } = usePrefs();
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const { data, error } = useAsync(() => api.get("/hotels"), "hotels");
  const hotels = (data?.hotels ?? []).filter((h) => (!city || h.city === city) && `${h.name} ${h.city} ${h.address}`.toLowerCase().includes(q.toLowerCase()));
  if (p.id !== "hotelhub") return <NotFound />;
  return (
    <Container className="py-5 sm:py-10">
      <h1 className="font-display text-2xl sm:text-4xl font-semibold text-ink">{t("Hôtels")}</h1>
      <div className="my-6 grid gap-3 sm:grid-cols-2"><Input aria-label={t("Recherche")} icon="search" placeholder={t("Nom de l'hôtel ou ville")} value={q} onChange={(e) => setQ(e.target.value)} /><Select aria-label={t("Ville")} placeholder={t("Toutes les villes")} value={city} onChange={(e) => setCity(e.target.value)} options={[...new Set((data?.hotels ?? []).map((h) => h.city))].map((c) => ({ value: c, label: c }))} /></div>
      {error && <Alert>{t(error.message)}</Alert>}
      {data && !hotels.length && <EmptyState title={t("Aucun résultat")} />}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{hotels.map((h) => <HotelCard key={h.id} hotel={h} />)}</div>
    </Container>
  );
}
export function HotelPage() {
  const { id } = useParams();
  const p = useRequiredPlatform();
  const { t } = usePrefs();
  const { user, requireAuth } = useAuth();
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const from = sp.get("from") ?? "", to = sp.get("to") ?? "";
  const { data, error } = useAsync(() => api.get(`/hotels/${id}`, { from, to }), `${id}:${from}:${to}`);
  const [chat, setChat] = useState(false);
  const [priv, setPriv] = useState(false);
  const [freeOnly, setFreeOnly] = useState(false);
  if (p.id !== "hotelhub" || error?.status === 404) return <NotFound />;
  if (error) return <Container className="py-12"><Alert>{t(error.message)}</Alert></Container>;
  if (!data) return <Container className="py-12"><Skeleton className="aspect-[16/7]" /></Container>;
  const { hotel: h, rooms, canPrivatize, manager, reviews } = data;
  const today = toISODate(new Date());
  const setDates = (f, e) => setSp(query({ from: f, to: e > f ? e : f ? addDays(f, 1) : "" }).slice(1), { replace: true, preventScrollReset: true });
  return (
    <Container className="py-4 sm:py-8">
      <h1 className="font-display text-2xl font-semibold text-ink sm:text-4xl lg:text-5xl">{h.name}</h1>
      <p className="mt-2 mb-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted"><Rating value={h.rating} reviews={h.reviews} /><span className="inline-flex items-center gap-1"><Icon name="pin" size={15} />{h.address}</span><span className="inline-flex items-center gap-1"><Icon name="clock" size={15} />{t("Réception ouverte de {a} à {b}", { a: h.receptionOpen, b: h.receptionClose })}</span></p>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-8">
          <Gallery images={h.images} alt={h.name} />
          <section><H2>{t("À propos")}</H2><p className="text-ink">{h.description}</p><ul className="mt-4 flex flex-wrap gap-2">{h.amenities.map((a) => <li key={a} className="rounded-full bg-surface-alt px-3 py-1.5 text-sm text-ink">{t(a)}</li>)}</ul></section>
          <section>
            <H2>{t("Chambres")}</H2>
            <div className="mb-5 grid grid-cols-2 gap-3 rounded-card border border-line bg-card p-4"><Input label={t("Arrivée")} type="date" min={today} value={from} onChange={(e) => setDates(e.target.value, to)} /><Input label={t("Départ")} type="date" min={from ? addDays(from, 1) : today} value={to} disabled={!from} onChange={(e) => setDates(from, e.target.value)} /><label className="col-span-2 flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} />{t("Chambres disponibles uniquement")}</label></div>
            <ul className="grid gap-4">
              {rooms.filter((r) => !freeOnly || r.free).map((r) => (
                <li key={r.id} className="flex flex-col overflow-hidden rounded-card border border-line bg-card sm:flex-row">
                  <img src={r.images[0]} alt="" className="h-44 w-full object-cover sm:w-56" />
                  <div className="flex flex-1 flex-col gap-2 p-5"><div className="flex flex-wrap justify-between gap-2"><p className="font-display text-xl text-ink">{r.title}</p><Badge tone={r.free ? "success" : "danger"}>{t(r.free ? "Disponible" : "Indisponible")}</Badge></div><p className="text-sm text-muted">{r.description} · {r.capacity} {t("pers.")}</p><p className="text-xs text-muted">{r.amenities.map((a) => t(a)).join(" · ")}</p><div className="mt-auto flex flex-wrap items-center justify-between gap-3"><Price amount={r.price} unit={t("nuit")} />{r.free && <Button size="sm" href={`/hotelhub/offres/${r.id}${query({ from, to })}`}>{t("Voir et réserver")}</Button>}</div></div>
                </li>
              ))}
            </ul>
          </section>
          <section><H2>{t("Avis des voyageurs")}</H2><ReviewList reviews={reviews} /></section>
        </div>
        <aside className="grid h-fit gap-5">
          <Button block icon="message" onClick={() => manager && requireAuth((u) => (u.id === manager.id ? navigate("/gestion") : setChat(true)))}>{t("Contacter l'hôtel")}</Button>
          {h.privatizationPrice && <Card className="p-5"><p className="flex items-center gap-2 font-display text-xl text-ink"><Icon name="crown" className="text-accent" />{t("Privatiser l'hôtel")}</p><p className="mt-2 text-sm text-muted">{t("Tout l'établissement pour vous : mariage, séminaire, séjour de groupe.")}</p><p className="my-3"><Price amount={h.privatizationPrice} unit={t("nuit")} /></p><Button block variant="accent" disabled={!canPrivatize} onClick={() => setPriv(true)}>{t(canPrivatize ? "Privatiser l'hôtel" : from && to ? "Indisponible à ces dates" : "Choisissez d'abord vos dates")}</Button></Card>}
          <Card className="p-5 text-sm text-ink"><p className="font-semibold">{t("Annulation")}</p><p className="mt-1 text-muted">{h.cancellationPolicy}</p>{h.phone && <p className="mt-3">{h.phone}</p>}{h.email && <p>{h.email}</p>}</Card>
          <MapView points={[{ id: h.id, lat: h.lat, lng: h.lng, label: h.name }]} />
        </aside>
      </div>
      <Modal open={chat && !!user} onClose={() => setChat(false)} title={h.name}>{manager && <Conversation contactId={manager.id} />}</Modal>
      <Modal open={priv} onClose={() => setPriv(false)} title={t("Privatiser l'hôtel")}><BookingWidget privatization={{ price: h.privatizationPrice, capacity: rooms.reduce((s, r) => s + r.capacity, 0) }} hotel={h} initial={{ from, to }} /></Modal>
    </Container>
  );
}
