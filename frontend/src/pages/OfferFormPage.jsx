// Créer ou modifier une annonce : un seul formulaire, adapté au service.
import { useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AMENITIES, FEATURES, TYPES } from "@shared/price-units.js";
import { PLATFORMS } from "@/config/platforms";
import { api } from "@/services/api";
import { usePrefs } from "@/lib/prefs";
import { useAuth } from "@/hooks/auth";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { PageShell } from "@/design-system/patterns/PageShell";
import { MapView } from "@/design-system/patterns/MapView";
import { Chips, FileInput, Input, Select, Textarea } from "@/design-system/ui/Form";
import { Alert, Card, Container, Skeleton } from "@/design-system/ui/primitives";
import { Button } from "@/design-system/ui/Button";
import { NotFound } from "./NotFoundPage";

const EMPTY = { title: "", category: "", number: "", country: "Cameroun", city: "", district: "", address: "", lat: null, lng: null, description: "", rules: "", price: "", capacity: 2, bedrooms: "", surface: "", images: [], video: "", amenities: [], features: [], extras: [], validFrom: "", validTo: "", kind: "listing", rooms: [] };
function Form({ platform, offer, hotels, hotelId }) {
  const { t } = usePrefs();
  const navigate = useNavigate();
  const [run, busy] = useAction();
  const [f, setF] = useState(() => ({ ...EMPTY, hotelId, ...(offer && Object.fromEntries(Object.entries(offer).map(([k, v]) => [k, v ?? EMPTY[k] ?? ""]))) }));
  const [room, setRoom] = useState({ title: "", surface: "", capacity: 2 });
  const hotel = platform === "hotelhub", free = platform === "room-renting", house = f.kind === "house";
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const put = (k) => (v) => setF({ ...f, [k]: v });
  const title = "font-display text-xl text-ink";
  async function submit(e) {
    e.preventDefault();
    const { id, status, ...body } = f;
    const r = await run(() => (offer ? api.patch(`/offers/${offer.id}`, { ...body, video: f.video || undefined }) : api.post("/offers", { ...body, platform, hotelId: f.hotelId || undefined })), offer ? "Annonce enregistrée" : "Annonce publiée");
    if (r) navigate("/gestion?tab=offers");
  }
  return (
    <form onSubmit={submit} className="grid gap-6">
      <Card className="grid gap-4 p-4 sm:p-6"><p className={title}>1. {t("Le logement")}</p>
        {free && !offer && <div className="grid gap-2 sm:grid-cols-2">{[["house", "Maison avec plusieurs chambres"], ["listing", "Chambre ou logement simple"]].map(([k, l]) => <button key={k} type="button" aria-pressed={f.kind === k} onClick={() => setF({ ...f, kind: k })} className={`rounded-control border-2 p-4 text-sm text-ink ${f.kind === k ? "border-primary" : "border-line"}`}>{t(l)}</button>)}</div>}
        {hotel && !offer && hotels.length > 1 && <Select label={t("Hôtel")} placeholder={t("Choisir")} value={f.hotelId ?? ""} onChange={set("hotelId")} options={hotels.map((h) => ({ value: h.id, label: h.name }))} />}
        <div className="grid gap-4 sm:grid-cols-2"><Input label={t("Titre")} value={f.title} onChange={set("title")} required /><Select label={t("Type")} placeholder={t("Choisir")} value={f.category} onChange={set("category")} options={[...new Set([...TYPES[platform], f.category].filter(Boolean))].map((v) => ({ value: v, label: t(v) }))} required />{hotel && <Input label={t("Numéro de chambre")} value={f.number} onChange={set("number")} required />}{!house && <Input label={t("Capacité")} type="number" min="1" value={f.capacity} onChange={set("capacity")} required />}{!hotel && !house && <Input label={t("Chambres")} type="number" min="1" value={f.bedrooms} onChange={set("bedrooms")} />}{!hotel && <Input label={t("Surface (m²)")} type="number" min="1" value={f.surface} onChange={set("surface")} required={house && !offer} />}{!free && <Input label={t("Prix par nuit (FCFA)")} type="number" min="1" value={f.price} onChange={set("price")} required hint={PLATFORMS[platform].rules.publicPrices ? undefined : t("Le prix n'est pas affiché sur le site : le voyageur le voit seulement au moment de payer.")} />}</div>
        <Textarea label={t("Description")} value={f.description} onChange={set("description")} required />
        {house && !offer && <div className="grid gap-3"><p className="text-sm font-semibold text-ink">{t("Chambres de la maison")}</p>{f.rooms.map((r, i) => <p key={i} className="flex justify-between rounded-control bg-surface-alt px-3 py-2 text-sm text-ink"><span>{r.title} · {r.surface} m² · {r.capacity} {t("pers.")}</span><button type="button" aria-label={t("Supprimer")} onClick={() => setF({ ...f, rooms: f.rooms.filter((_, j) => j !== i) })}>✕</button></p>)}<div className="grid gap-2 sm:grid-cols-4"><Input aria-label={t("Titre de la chambre")} placeholder={t("Titre de la chambre")} value={room.title} onChange={(e) => setRoom({ ...room, title: e.target.value })} /><Input aria-label={t("Surface (m²)")} placeholder="m²" type="number" min="1" value={room.surface} onChange={(e) => setRoom({ ...room, surface: e.target.value })} /><Input aria-label={t("Capacité")} type="number" min="1" value={room.capacity} onChange={(e) => setRoom({ ...room, capacity: e.target.value })} /><Button variant="outline" icon="plus" disabled={!room.title || !room.surface} onClick={() => { setF({ ...f, rooms: [...f.rooms, { title: room.title, surface: Number(room.surface), capacity: Number(room.capacity) }] }); setRoom({ title: "", surface: "", capacity: 2 }); }}>{t("Ajouter")}</Button></div></div>}
      </Card>
      {!hotel && <Card className="grid gap-4 p-4 sm:p-6"><p className={title}>2. {t("Où ?")}</p><div className="grid gap-4 sm:grid-cols-2"><Input label={t("Pays")} value={f.country} onChange={set("country")} /><Input label={t("Ville")} value={f.city} onChange={set("city")} required /><Input label={t("Quartier")} value={f.district} onChange={set("district")} /><Input label={t("Adresse")} value={f.address} onChange={set("address")} /></div><p className="text-sm text-muted">{t("Touchez la carte pour placer votre logement.")}</p><MapView points={f.lat != null && f.lat !== "" ? [{ id: "x", lat: Number(f.lat), lng: Number(f.lng) }] : []} onPick={(lat, lng) => setF((c) => ({ ...c, lat, lng }))} /></Card>}
      <Card className="grid gap-5 p-4 sm:p-6"><p className={title}>3. {t("Confort et atouts")}</p><Chips label={t("Équipements")} options={[...new Set([...AMENITIES, ...f.amenities])]} value={f.amenities} onChange={put("amenities")} />{!hotel && <Chips label={t("Les atouts")} options={FEATURES} value={f.features} onChange={put("features")} />}
        {!hotel && <div className="grid gap-3"><p className="text-sm font-semibold text-ink">{t(PLATFORMS[platform].extrasTitle)}</p>{f.extras.map((x, i) => <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">{["title", "description"].map((k) => <Input key={k} aria-label={t(k === "title" ? "Titre" : "Description")} placeholder={t(k === "title" ? "Titre" : "Description")} value={x[k]} onChange={(e) => put("extras")(f.extras.map((y, j) => (j === i ? { ...y, [k]: e.target.value } : y)))} />)}<Button variant="ghost" icon="trash" onClick={() => put("extras")(f.extras.filter((_, j) => j !== i))}>{t("Supprimer")}</Button></div>)}<Button variant="outline" size="sm" icon="plus" onClick={() => put("extras")([...f.extras, { title: "", description: "" }])}>{t("Ajouter")}</Button></div>}
        {!hotel && <Textarea label={t("Règles de la maison")} rows={2} value={f.rules} onChange={set("rules")} />}
        {platform === "house-renting" && <div className="grid gap-4 sm:grid-cols-2"><Input label={t("Disponible à partir du")} type="date" value={f.validFrom} onChange={set("validFrom")} /><Input label={t("Jusqu'au")} type="date" value={f.validTo} onChange={set("validTo")} /></div>}
      </Card>
      <Card className="grid gap-5 p-4 sm:p-6"><p className={title}>4. {t("Photos")}</p><FileInput label={t("Photos")} hint={free && !offer ? t("5 photos sont demandées (3 Mo maximum chacune).") : t("3 Mo maximum par photo.")} max={free && !offer ? 5 : 8} value={f.images} onChange={put("images")} />{!hotel && <FileInput label={t("Vidéo (facultatif)")} hint={t("4 Mo maximum.")} accept="video/mp4,video/webm" max={1} value={f.video ? [f.video] : []} onChange={(v) => put("video")(v[0] ?? "")} />}</Card>
      <Button type="submit" size="lg" loading={busy} className="sticky bottom-20 z-20 shadow-lg lg:bottom-4">{t(offer ? "Enregistrer" : "Publier l'annonce")}</Button>
    </form>
  );
}
export default function OfferFormPage() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const { user, ready, isManager } = useAuth();
  const { t } = usePrefs();
  const { data, error } = useAsync(() => api.get("/manage"), `form:${user?.id}`, isManager);
  if (!user) return ready ? <Navigate to="/connexion?next=/gestion" replace /> : null;
  if (!isManager) return <Navigate to="/devenir-hote" replace />;
  const offer = id && data?.offers.find((o) => o.id === id);
  const platform = offer ? offer.platform : data?.hotels.length ? "hotelhub" : sp.get("service");
  if (data && id && !offer) return <PageShell><NotFound /></PageShell>;
  return (
    <PageShell platform={PLATFORMS[platform] ? platform : undefined}><Container className="max-w-4xl py-5 sm:py-10">
      <h1 className="mb-4 font-display text-2xl sm:mb-8 sm:text-4xl font-semibold text-ink">{t(id ? "Modifier l'annonce" : "Nouvelle annonce")}</h1>
      {error && <Alert>{t(error.message)}</Alert>}{!data ? <Skeleton className="h-96" /> : PLATFORMS[platform] ? <Form platform={platform} offer={offer || null} hotels={data.hotels} hotelId={sp.get("hotel") ?? data.hotels[0]?.id} /> : <div className="grid gap-4 sm:grid-cols-2">{["house-renting", "room-renting"].map((p) => <Button key={p} size="lg" href={`/gestion/annonce?service=${p}`} icon={PLATFORMS[p].logo}>{PLATFORMS[p].name}</Button>)}</div>}
    </Container></PageShell>
  );
}
