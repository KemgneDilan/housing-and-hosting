// Réservation : une seule fiche pour hôtel, privatisation, maison, chambre(s).
// La navigation est libre ; la connexion n'est demandée qu'ici.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/services/api";
import { getPlatform } from "@/config/platforms";
import { addDays, toISODate } from "@shared/format.js";
import { quote } from "@shared/pricing.js";
import { usePrefs } from "@/lib/prefs";
import { useAuth } from "@/hooks/auth";
import { useAction } from "@/hooks/useAction";
import { Button } from "@/design-system/ui/Button";
import { FileInput, Input, Select, Textarea } from "@/design-system/ui/Form";
import { Alert, Card, Price } from "@/design-system/ui/primitives";

export function BookingWidget({ offer, hotel, rooms = [], privatization, initial = {} }) {
  const platform = getPlatform(privatization ? "hotelhub" : offer.platform);
  const { t, money, date } = usePrefs();
  const { user, requireAuth, hostMode } = useAuth();
  const navigate = useNavigate();
  const [run, busy] = useAction();
  const today = toISODate(new Date());
  const [f, setF] = useState({ startDate: initial.from || addDays(today, 1), endDate: initial.to || addDays(initial.from || today, 3), guests: 1, arrivalTime: "", note: "" });
  const [mode, setMode] = useState("whole");
  const [roomIds, setRoomIds] = useState([]);
  const [files, setFiles] = useState([]);
  const house = offer?.kind === "house";
  const chosen = house && mode === "rooms" ? rooms.filter((r) => roomIds.includes(r.id)) : rooms;
  const capacity = privatization ? privatization.capacity : house ? Math.max(1, chosen.reduce((s, r) => s + r.capacity, 0)) : offer.capacity;
  const price = privatization ? privatization.price : offer.price;
  const q = price !== null ? quote(price, f.startDate, f.endDate) : null;
  const free = platform.rules.answerHours > 0;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  if (offer?.canEdit) return <Card className="p-6"><p className="mb-4 text-sm text-muted">{t("C'est votre annonce.")}</p><Button href="/gestion" block>{t("Espace gestion")}</Button></Card>;
  if (user && user.role !== "CLIENT") return <Card className="p-6 text-sm text-muted">{t("Seuls les comptes voyageurs peuvent réserver.")}</Card>;
  if (hostMode) return <Card className="p-6 text-sm text-muted">{t("Vous êtes en mode hôte. Passez en mode voyageur pour réserver.")}</Card>;
  if (offer && !offer.free && offer.status !== "active") return <Card className="p-6"><Alert tone="info">{t("Ce logement n'est pas disponible")}</Alert></Card>;

  function submit(e) {
    e.preventDefault();
    requireAuth(async () => {
      const r = await run(() => api.post("/bookings", { ...f, guests: Number(f.guests), attachments: files, ...(privatization ? { mode: "privatization", hotelId: hotel.id } : { offerId: offer.id, mode: house ? mode : "single", roomIds }) }));
      if (r) navigate(platform.rules.paid ? `/paiement/${r.booking.id}` : `/compte?nouvelle=${r.booking.id}`);
    }, "Connectez-vous ou créez votre compte pour réserver.");
  }
  return (
    <Card className="p-6 shadow-lg max-lg:border-0 max-lg:p-0 max-lg:shadow-none">
      {price !== null ? <Price amount={price} unit={t("nuit")} size="lg" /> : <p className="font-display text-2xl font-semibold text-primary">{t(free ? "Échange gratuit" : "Réservez votre séjour")}</p>}
      {free && <p className="mt-2 text-sm text-muted">{t("Votre hôte vous accueille dans un esprit d'entraide. Il a 24 h pour vous répondre.")}</p>}
      <form onSubmit={submit} className="mt-5 grid gap-4">
        {house && (
          <fieldset className="grid gap-2 text-sm text-ink">
            <legend className="mb-1 text-xs font-semibold uppercase">{t("Que souhaitez-vous ?")}</legend>
            {[["whole", "La maison entière"], ["rooms", "Choisir des chambres"]].map(([v, l]) => <label key={v} className="flex items-center gap-2"><input type="radio" name="mode" checked={mode === v} onChange={() => setMode(v)} />{t(l)}</label>)}
            {mode === "rooms" && rooms.map((r) => <label key={r.id} className="ml-6 flex items-center gap-2"><input type="checkbox" disabled={!r.free} checked={roomIds.includes(r.id)} onChange={(e) => setRoomIds(e.target.checked ? [...roomIds, r.id] : roomIds.filter((x) => x !== r.id))} />{r.title}</label>)}
          </fieldset>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Input label={t("Arrivée")} type="date" min={today} value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value, endDate: e.target.value >= f.endDate ? addDays(e.target.value || today, 1) : f.endDate })} required />
          <Input label={t("Départ")} type="date" min={addDays(f.startDate || today, 1)} value={f.endDate} onChange={set("endDate")} required />
        </div>
        <Select label={t("Voyageurs")} value={String(Math.min(f.guests, capacity))} onChange={set("guests")} options={Array.from({ length: Math.min(capacity, 60) }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} />
        {hotel && <Input label={t("Heure d'arrivée")} type="time" value={f.arrivalTime} onChange={set("arrivalTime")} required hint={t("Réception ouverte de {a} à {b}", { a: hotel.receptionOpen, b: hotel.receptionClose })} />}
        {free && <Textarea label={t("Présentez-vous à votre hôte")} rows={3} value={f.note} onChange={set("note")} />}
        {free && user && <FileInput label={t("Photos (facultatif)")} value={files} onChange={setFiles} max={5} isPrivate />}
        {offer?.validFrom && <p className="text-xs text-muted">{t("Proposé du {a} au {b}", { a: date(offer.validFrom), b: date(offer.validTo) })}</p>}
        {q && <p className="flex justify-between border-t border-line pt-4 font-semibold text-ink"><span>{t("Total pour {n} nuit(s)", { n: q.nights })}</span><span>{money(q.total)}</span></p>}
        {hotel?.cancellationPolicy && <p className="text-xs text-muted"><strong>{t("Annulation :")}</strong> {hotel.cancellationPolicy}</p>}
        <Button type="submit" size="lg" block loading={busy} disabled={house && mode === "rooms" && !roomIds.length}>{t(privatization ? "Privatiser l'hôtel" : free ? "Envoyer ma demande" : platform.bookingCta)}</Button>
        {!user && <p className="text-center text-xs text-muted">{t("La connexion n'est demandée qu'à cette étape.")}</p>}
      </form>
    </Card>
  );
}
