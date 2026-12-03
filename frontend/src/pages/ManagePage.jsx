// Espace gestion : hôtes, directeurs d'hôtel et PDG partagent les mêmes écrans.
import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { PLATFORMS } from "@/config/platforms";
import { AMENITIES } from "@shared/price-units.js";
import { api } from "@/services/api";
import { usePrefs } from "@/lib/prefs";
import { useAuth } from "@/hooks/auth";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { PageShell } from "@/design-system/patterns/PageShell";
import { Workspace } from "@/design-system/patterns/Workspace";
import { ReviewList } from "@/design-system/patterns/Reviews";
import { Inbox } from "@/design-system/patterns/Chat";
import { Modal } from "@/design-system/ui/Modal";
import { Button } from "@/design-system/ui/Button";
import { Chips, FileInput, Input, Select, Textarea } from "@/design-system/ui/Form";
import { Alert, Badge, Bar, Card, EmptyState, Rating, Skeleton, Stat, StatusBadge, Table, statusLabel } from "@/design-system/ui/primitives";
import { Countdown } from "./AccountPage";

function BookingsTab({ bookings, reload, compact }) {
  const { t, money, date } = usePrefs();
  const [run, busy] = useAction();
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState(null);
  const act = async (b, action, msg) => {
    const reason = action === "refuse" ? window.prompt(t("Motif du refus (facultatif)")) : undefined;
    if (reason === null || (action === "cancel" && !window.confirm(t("Annuler et rembourser cette réservation ?")))) return;
    if (await run(() => api.post(`/bookings/${b.id}`, { action, reason }), msg)) { setOpen(null); reload(); }
  };
  const actions = (b) => {
    const a = [];
    if ((b.platform === "room-renting" && b.status === "PENDING") || (b.platform === "hotelhub" && b.status === "PAID")) a.push(["accept", "Accepter", "Réservation acceptée", "primary"]);
    if (["PENDING", "UNPAID", "PAID"].includes(b.status)) a.push(["refuse", "Refuser", "Réservation refusée", "outline"]);
    if (b.platform === "hotelhub" && b.status === "CONFIRMED") a.push(["complete", "Terminer", "Séjour terminé", "primary"]);
    if (["UNPAID", "PAID", "CONFIRMED"].includes(b.status)) a.push(["cancel", "Annuler", "Réservation annulée", "ghost"]);
    return <div className="flex flex-wrap gap-1.5">{a.map(([k, l, m, v]) => <Button key={k} size="sm" variant={v} disabled={busy} onClick={() => act(b, k, m)}>{t(l)}</Button>)}<Button size="sm" variant="ghost" icon="eye" onClick={() => setOpen(b)}>{t("Détails")}</Button></div>;
  };
  const list = bookings.filter((b) => !filter || b.status === filter);
  return (
    <>
      {!compact && <div className="mb-4 w-full sm:w-56"><Select aria-label={t("Statut")} placeholder={t("Tous les statuts")} value={filter} onChange={(e) => setFilter(e.target.value)} options={[...new Set(bookings.map((b) => b.status))].map((s) => ({ value: s, label: t(statusLabel(s)) }))} /></div>}
      <Table empty={t("Aucune réservation")} head={[t("Voyageur"), t("Logement"), t("Dates"), t("Montant"), t("Statut"), t("Actions")]} rows={list.map((b) => ({ key: b.id, actions: true, cells: [b.client.name, t(b.title), <span key="d" className="whitespace-nowrap">{date(b.startDate)}<br />{date(b.endDate)}</span>, b.total === null ? t("Gratuit") : <span key="m">{money(b.total)}<span className="block text-xs text-muted">{b.payMethod === "CASH" ? t("à régler sur place") : b.paid ? `${t("Payé")} ${money(b.paid)}` : t("Non payé")}</span></span>, <span key="s"><StatusBadge status={b.status} />{b.status === "PENDING" && b.expiresAt && <span className="mt-1 block"><Countdown to={b.expiresAt} /></span>}</span>, actions(b)] }))} />
      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? `#${open.id} — ${t(open.title)}` : ""}>
        {open && <div className="grid gap-2 text-sm text-ink"><p><strong>{open.client.name}</strong></p><p>{open.client.email}{open.client.phone && ` · ${open.client.phone}`}</p><p>{date(open.startDate)} → {date(open.endDate)} · {t("{n} voyageur(s)", { n: open.guests })}{open.arrivalTime && ` · ${t("Arrivée à {h}", { h: open.arrivalTime })}`}</p><p>{open.units.map((u) => u.title).join(", ")}</p>{open.note && <p className="rounded-control bg-surface-alt p-3">{open.note}</p>}<div className="flex flex-wrap gap-2">{open.attachments.map((a) => <a key={a} href={a} target="_blank" rel="noreferrer"><img src={a} alt="" className="size-20 rounded-control object-cover" /></a>)}</div><Button variant="outline" size="sm" icon="message" href={`/gestion?tab=messages&contact=${open.client.id}`}>{t("Écrire")}</Button></div>}
      </Modal>
    </>
  );
}
function OffersTab({ offers, hotels, reload }) {
  const { t, money } = usePrefs();
  const [run, busy] = useAction();
  const [q, setQ] = useState("");
  const list = offers.filter((o) => !o.parentId && `${o.title} ${o.number ?? ""} ${o.city}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="mb-5 flex flex-wrap gap-3"><div className="min-w-48 flex-1"><Input aria-label={t("Recherche")} icon="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Recherche")} /></div>{hotels.length ? <Button icon="plus" href="/gestion/annonce">{t("Ajouter une chambre")}</Button> : ["house-renting", "room-renting"].map((p) => <Button key={p} icon="plus" variant={p === "room-renting" ? "outline" : "primary"} href={`/gestion/annonce?service=${p}`}>{PLATFORMS[p].name}</Button>)}</div>
      {!list.length && <EmptyState icon="house" title={t("Aucune annonce")} />}
      <div className="grid gap-4 xl:grid-cols-2">
        {list.map((o) => (
          <Card key={o.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-4 gap-y-2 p-4"><img src={o.images[0]} alt="" className="size-22 rounded-control object-cover" /><div className="flex min-w-0 flex-col gap-1">
            <Link to={`/${o.platform}/offres/${o.id}`} className="truncate font-semibold text-ink">{o.title}</Link><p className="truncate text-xs text-muted">{PLATFORMS[o.platform].name} · {o.host} · {o.city}</p>
            <p className="flex flex-wrap items-center gap-2 text-sm text-ink"><Rating value={o.rating} reviews={o.reviews} />{o.price !== null && <span>{money(o.price)} / {t("nuit")}</span>}</p>
            <p><Badge tone={o.status === "active" ? "success" : "danger"}>{t({ active: "Disponible", inactive: "Indisponible", disabled: "Désactivée par l'administration" }[o.status])}</Badge></p>
            </div><div className="col-span-2 flex flex-wrap gap-1 border-t border-line pt-2"><Button size="sm" variant="ghost" icon="edit" href={`/gestion/annonce/${o.id}`}>{t("Modifier")}</Button>{o.status !== "disabled" && <Button size="sm" variant="ghost" disabled={busy} onClick={async () => { if (await run(() => api.patch(`/offers/${o.id}`, { status: o.status === "active" ? "inactive" : "active" }), "Statut modifié")) reload(); }}>{t(o.status === "active" ? "Rendre indisponible" : "Rendre disponible")}</Button>}<Button size="sm" variant="ghost" icon="trash" disabled={busy} onClick={async () => { if (window.confirm(t("Supprimer cette annonce ?")) && (await run(() => api.del(`/offers/${o.id}`), "Annonce supprimée"))) reload(); }}>{t("Supprimer")}</Button></div>
          </Card>
        ))}
      </div>
    </>
  );
}
function CalendarTab({ offers, bookings }) {
  const { t, locale } = usePrefs();
  const [m, setM] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [pick, setPick] = useState(null);
  const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const iso = (d) => `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const live = bookings.filter((b) => ["PENDING", "UNPAID", "PAID", "CONFIRMED", "COMPLETED"].includes(b.status));
  const rows = offers.filter((o) => o.kind !== "house");
  const at = (o, d) => live.find((b) => b.units.some((u) => u.id === o.id) && b.startDate <= iso(d) && b.endDate > iso(d));
  const color = { PENDING: "bg-amber-500", UNPAID: "bg-amber-500", PAID: "bg-sky-600", CONFIRMED: "bg-emerald-600", COMPLETED: "bg-slate-500" };
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3 sm:justify-start"><Button size="sm" variant="outline" icon="left" onClick={() => setM(new Date(m.getFullYear(), m.getMonth() - 1, 1))}><span className="sr-only sm:not-sr-only">{t("Précédent")}</span></Button><p className="font-semibold text-ink">{m.toLocaleDateString(locale, { month: "long", year: "numeric" })}</p><Button size="sm" variant="outline" iconRight="right" onClick={() => setM(new Date(m.getFullYear(), m.getMonth() + 1, 1))}><span className="sr-only sm:not-sr-only">{t("Suivant")}</span></Button></div>
      <div className="overflow-x-auto rounded-card border border-line bg-card"><table className="text-xs"><thead><tr><th className="sticky left-0 bg-card px-3 py-2 text-left text-muted">{t("Logement")}</th>{Array.from({ length: days }, (_, i) => <th key={i} className="min-w-7 px-1 text-muted">{i + 1}</th>)}</tr></thead><tbody>{rows.map((o) => <tr key={o.id} className="border-t border-line"><th className="sticky left-0 max-w-28 truncate sm:max-w-40 bg-card px-3 py-2 text-left font-medium text-ink">{o.title}</th>{Array.from({ length: days }, (_, i) => { const b = at(o, i + 1); return <td key={i} className="p-0.5">{b ? <button type="button" aria-label={`${b.client.name} ${iso(i + 1)}`} onClick={() => setPick(b)} className={`h-6 w-full rounded-sm ${color[b.status]}`} /> : <div className="h-6 rounded-sm bg-surface-alt" />}</td>; })}</tr>)}</tbody></table></div>
      <p className="mt-3 flex flex-wrap gap-4 text-xs text-muted">{[["UNPAID", "En attente"], ["PAID", "Payée, en attente"], ["CONFIRMED", "Confirmée"], ["COMPLETED", "Terminée"]].map(([s, l]) => <span key={s} className="flex items-center gap-1.5"><span className={`size-3 rounded-sm ${color[s]}`} />{t(l)}</span>)}</p>
      <Modal open={!!pick} onClose={() => setPick(null)} title={pick?.client.name}>{pick && <p className="text-sm text-ink">{t(pick.title)}<br />{pick.startDate} → {pick.endDate}<br /><StatusBadge status={pick.status} /></p>}</Modal>
    </div>
  );
}
function EarningsTab({ earnings: e, offers, bookings }) {
  const { t, money } = usePrefs();
  const nights = offers.filter((o) => !o.parentId).map((o) => [o.title, bookings.filter((b) => b.offerId === o.id && ["CONFIRMED", "COMPLETED"].includes(b.status)).reduce((s, b) => s + b.nights, 0)]).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const max = Math.max(1, ...nights.map((n) => n[1]));
  return <div className="grid gap-6"><div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-4"><Stat icon="wallet" label={t("Total encaissé")} value={money(e.gross)} /><Stat icon="chart" label={t("Commission de la plateforme")} value={money(e.commission)} /><Stat icon="wallet" label={t("Net pour vous")} value={money(e.net)} /></div><Table empty={t("Aucun gain pour l'instant")} head={[t("Annonce"), t("Paiements"), t("Total encaissé"), t("Net pour vous")]} rows={e.byOffer.map((o) => ({ key: o.id, cells: [o.title, o.count, money(o.gross), money(o.net)] }))} /><Card className="grid gap-3 p-6"><p className="font-semibold text-ink">{t("Nuits réservées par annonce")}</p>{nights.map(([l, n]) => <div key={l} className="text-sm text-ink"><p className="mb-1 flex justify-between gap-3"><span className="truncate">{l}</span><span>{n}</span></p><Bar value={(100 * n) / max} /></div>)}</Card><Button variant="outline" className="w-fit" href="/compte?tab=wallet" icon="wallet">{t("Voir mon porte-monnaie")}</Button></div>;
}
function StatsTab({ hotels }) {
  const { t, money, date } = usePrefs();
  const [q, setQ] = useState(""), [sort, setSort] = useState("name");
  const list = hotels.filter((h) => `${h.name} ${h.city}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : b.stats[sort] - a.stats[sort]);
  return <div className="grid gap-5">{hotels.length > 1 && <div className="grid gap-3 sm:grid-cols-2"><Input aria-label={t("Recherche")} icon="search" placeholder={t("Recherche")} value={q} onChange={(e) => setQ(e.target.value)} /><Select aria-label={t("Trier")} value={sort} onChange={(e) => setSort(e.target.value)} options={[["name", "Nom"], ["revenue", "Recettes"], ["occupancy", "Occupation"], ["bookings", "Réservations"]].map(([value, l]) => ({ value, label: t(l) }))} /></div>}{list.map((h) => <Card key={h.id} className="grid gap-4 p-4 sm:p-6"><p className="font-display text-xl text-ink">{h.name}<span className="ml-2 text-sm text-muted">{h.city}</span></p><div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4"><Stat icon="calendar" label={t("Réservations ce mois")} value={h.stats.monthBookings} /><Stat icon="wallet" label={t("Recettes ce mois")} value={money(h.stats.monthRevenue)} /><Stat icon="wallet" label={t("Recettes totales")} value={money(h.stats.revenue)} /><Stat icon="bed-double" label={t("Chambres ouvertes")} value={`${h.stats.open}/${h.stats.rooms}`} /></div><div><p className="mb-1 flex justify-between text-sm text-ink"><span>{t("Occupation des 30 prochains jours")}</span><span>{h.stats.occupancy} %</span></p><Bar value={h.stats.occupancy} /></div><div className="flex h-32 items-end gap-2" role="img" aria-label={t("Occupation de la semaine")}>{h.stats.week.map((d) => <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1 text-[10px] text-muted"><span>{d.value} %</span><div className="w-full rounded-t bg-primary" style={{ height: `${Math.max(2, d.value * 0.7)}%` }} />{date(d.date, { weekday: "short" })}</div>)}</div></Card>)}</div>;
}
function HotelSettings({ hotel, reload }) {
  const { t } = usePrefs();
  const [f, setF] = useState({ ...hotel, privatizationPrice: hotel.privatizationPrice ?? "" });
  const [run, busy] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return <Card className="p-4 sm:p-6"><form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); const { id, stats, rating, reviews, ...b } = f; if (await run(() => api.patch(`/hotels/${hotel.id}`, b), "Hôtel enregistré")) reload(); }}><p className="font-display text-xl text-ink">{hotel.name}</p><div className="grid gap-4 sm:grid-cols-2">{[["name", "Nom"], ["email", "E-mail"], ["phone", "Téléphone"], ["country", "Pays"], ["city", "Ville"], ["address", "Adresse"]].map(([k, l]) => <Input key={k} label={t(l)} value={f[k] ?? ""} onChange={set(k)} />)}<Input label={t("Ouverture de la réception")} type="time" value={f.receptionOpen} onChange={set("receptionOpen")} /><Input label={t("Fermeture de la réception")} type="time" value={f.receptionClose} onChange={set("receptionClose")} /><Input label={t("Prix de privatisation par nuit (FCFA, vide = non proposé)")} type="number" min="0" value={f.privatizationPrice} onChange={set("privatizationPrice")} /></div><Textarea label={t("Politique d'annulation")} value={f.cancellationPolicy} onChange={set("cancellationPolicy")} /><Textarea label={t("Description")} value={f.description} onChange={set("description")} /><Chips label={t("Équipements")} options={[...new Set([...AMENITIES, ...f.amenities])]} value={f.amenities} onChange={(amenities) => setF({ ...f, amenities })} /><FileInput label={t("Photos")} max={8} value={f.images} onChange={(images) => setF({ ...f, images })} /><label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />{t("Hôtel ouvert aux réservations")}</label><Button type="submit" loading={busy}>{t("Enregistrer")}</Button></form></Card>;
}
/** Liste modifiable (personnel ou directeurs) avec fenêtre d'ajout. */
function People({ items, fields, url, reload, addLabel, blank, describe }) {
  const { t } = usePrefs();
  const [edit, setEdit] = useState(null);
  const [run, busy] = useAction();
  return <div><Button className="mb-5" icon="plus" onClick={() => setEdit(blank)}>{t(addLabel)}</Button>{!items.length && <EmptyState icon="users" title={t("Personne pour l'instant")} />}<div className="grid gap-3 md:grid-cols-2">{items.map((p) => <Card key={p.id} className="flex flex-wrap items-center gap-2 p-4"><div className="min-w-40 flex-1 text-sm break-words text-muted">{describe(p)}</div><Button size="sm" variant="ghost" icon="edit" onClick={() => setEdit({ ...blank, ...p })}>{t("Modifier")}</Button><Button size="sm" variant="ghost" icon="trash" disabled={busy} onClick={async () => { if (window.confirm(t("Supprimer ?")) && (await run(() => api.del(`${url}/${p.id}`), "Supprimé"))) reload(); }}>{t("Supprimer")}</Button></Card>)}</div><Modal open={!!edit} onClose={() => setEdit(null)} title={t(edit?.id ? "Modifier" : addLabel)}>{edit && <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => (edit.id ? api.patch(`${url}/${edit.id}`, edit) : api.post(url, edit)), "Enregistré")) { setEdit(null); reload(); } }}>{fields.map(([k, l, type, options]) => options ? <Select key={k} label={t(l)} placeholder={t("Choisir")} value={String(edit[k] ?? "")} onChange={(e) => setEdit({ ...edit, [k]: type === "bool" ? e.target.value === "true" : e.target.value })} options={options} /> : <Input key={k} label={t(l)} type={type} value={edit[k] ?? ""} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} hint={type === "password" && edit.id ? t("Laissez vide pour ne pas changer.") : undefined} />)}<Button type="submit" loading={busy}>{t("Enregistrer")}</Button></form>}</Modal></div>;
}
export default function ManagePage() {
  const { user, ready, isManager, notifications } = useAuth();
  const { t, money } = usePrefs();
  const [sp, setSp] = useSearchParams();
  const [hotelId, setHotelId] = useState("");
  const { data, error, reload } = useAsync(() => api.get("/manage"), `manage:${user?.id}`, isManager);
  if (!user) return ready ? <Navigate to="/connexion?next=/gestion" replace /> : null;
  if (!isManager) return <Navigate to="/devenir-hote" replace />;
  const boss = user.role === "PDG", hotelier = boss || user.role === "DIRECTEUR";
  const ok = (id) => !hotelId || id === hotelId;
  const d = data && { ...data, hotels: data.hotels.filter((h) => ok(h.id)), offers: data.offers.filter((o) => ok(o.hotelId)), bookings: data.bookings.filter((b) => ok(b.hotelId)), reviews: data.reviews.filter((r) => ok(r.hotelId)), staff: data.staff.filter((s) => ok(s.hotelId)) };
  const waiting = d?.bookings.filter((b) => ["PENDING", "PAID"].includes(b.status)).length;
  const groups = [
    ["Au quotidien", [["overview", "Vue d'ensemble", "grid"], ["bookings", "Réservations", "calendar", waiting], ["calendar", "Calendrier", "clock"], ["messages", "Messages", "message", notifications.unreadMessages]]],
    [hotelier ? "Mon établissement" : "Mes logements", [["offers", hotelier ? "Chambres" : "Annonces", "bed-double"], hotelier && ["settings", boss ? "Hôtels" : "Réglages de l'hôtel", "settings"], boss && ["directors", "Directeurs", "user"], hotelier && ["staff", "Personnel", "users"]]],
    ["Résultats", [hotelier ? ["stats", "Statistiques", "chart"] : ["earnings", "Mes gains", "wallet"], ["reviews", "Avis", "star"]]],
  ];
  const tabs = groups.flatMap(([, i]) => i).filter(Boolean);
  const tab = tabs.some(([id]) => id === sp.get("tab")) ? sp.get("tab") : "overview";
  const go = (id) => setSp({ tab: id });
  const sum = (k) => d.hotels.reduce((s, h) => s + h.stats[k], 0);
  return (
    <PageShell platform={hotelier ? "hotelhub" : undefined}><Workspace title={t("Espace gestion")} subtitle={`${user.firstName} · ${t(user.role === "CLIENT" ? "HOTE" : user.role)}`} groups={groups} value={tab} onChange={go} action={data?.hotels.length > 1 && <div className="w-full sm:w-60"><Select aria-label={t("Hôtel")} placeholder={t("Tous les hôtels")} value={hotelId} onChange={(e) => setHotelId(e.target.value)} options={data.hotels.map((h) => ({ value: h.id, label: h.name }))} /></div>}>
      {error && <Alert>{t(error.message)}</Alert>}
      {!d ? <Skeleton className="h-64" /> : <>
        {tab === "overview" && <div className="grid gap-8"><div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">{hotelier ? <><Stat icon="hotel" label={t(boss ? "Hôtels" : "Chambres")} value={boss ? d.hotels.length : sum("rooms")} /><Stat icon="calendar" label={t("Séjours confirmés")} value={sum("active")} onClick={() => go("bookings")} /><Stat icon="chart" label={t("Occupation")} value={`${d.hotels.length ? Math.round(sum("occupancy") / d.hotels.length) : 0} %`} onClick={() => go("stats")} /><Stat icon="wallet" label={t("Recettes totales")} value={money(sum("revenue"))} onClick={() => go("stats")} /></> : <><Stat icon="house" label={t("Annonces")} value={d.offers.filter((o) => !o.parentId).length} onClick={() => go("offers")} /><Stat icon="calendar" label={t("Réservations")} value={d.bookings.length} onClick={() => go("bookings")} /><Stat icon="clock" label={t("En attente")} value={waiting} onClick={() => go("bookings")} /><Stat icon="wallet" label={t("Net pour vous")} value={money(d.earnings.net)} onClick={() => go("earnings")} /></>}</div><section><h2 className="mb-4 font-display text-xl text-ink sm:text-2xl">{t("Dernières réservations")}</h2><BookingsTab compact bookings={d.bookings.slice(0, 5)} reload={reload} /></section><section><h2 className="mb-4 font-display text-2xl text-ink">{t("Derniers avis")}</h2><ReviewList reviews={d.reviews.slice(0, 3)} onReply={reload} /></section></div>}
        {tab === "bookings" && <BookingsTab bookings={d.bookings} reload={reload} />}{tab === "offers" && <OffersTab offers={d.offers} hotels={data.hotels} reload={reload} />}{tab === "calendar" && <CalendarTab offers={d.offers} bookings={d.bookings} />}
        {tab === "earnings" && <EarningsTab earnings={d.earnings} offers={d.offers} bookings={d.bookings} />}{tab === "stats" && <StatsTab hotels={d.hotels} />}{tab === "reviews" && <ReviewList reviews={d.reviews} onReply={reload} />}
        {tab === "staff" && <People items={d.staff} url="/staff" reload={reload} addLabel="Ajouter une personne" blank={{ name: "", role: "", contact: "", active: true, hotelId: hotelId || data.hotels[0]?.id }} fields={[["name", "Nom"], ["role", "Rôle"], ["contact", "Contact"], ["active", "Statut", "bool", [{ value: "true", label: t("Actif") }, { value: "false", label: t("Inactif") }]], boss && ["hotelId", "Hôtel", "", data.hotels.map((h) => ({ value: h.id, label: h.name }))]].filter(Boolean)} describe={(p) => <><p className="font-semibold text-ink">{p.name} {!p.active && <Badge tone="danger">{t("Inactif")}</Badge>}</p><p>{p.role} · {p.contact}</p></>} />}
        {tab === "directors" && <People items={data.directors} url="/directors" reload={reload} addLabel="Nouveau directeur" blank={{ firstName: "", lastName: "", email: "", phone: "", gender: "", password: "", hotelId: "" }} fields={[["firstName", "Prénom"], ["lastName", "Nom"], ["email", "E-mail", "email"], ["phone", "Téléphone"], ["password", "Mot de passe", "password"], ["hotelId", "Hôtel", "", data.hotels.map((h) => ({ value: h.id, label: h.name }))]]} describe={(p) => <><p className="font-semibold text-ink">{p.firstName} {p.lastName}</p><p>{p.email}</p><p>{data.hotels.find((h) => h.id === p.hotelId)?.name}</p></>} />}
        {tab === "messages" && <Inbox key={sp.get("contact")} initial={Number(sp.get("contact")) || undefined} />}{tab === "settings" && <div className="grid gap-6">{d.hotels.map((h) => <HotelSettings key={h.id} hotel={h} reload={reload} />)}</div>}
      </>}
    </Workspace></PageShell>
  );
}
