// Administration commune aux trois services.
import { useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { PLATFORMS, PLATFORM_IDS } from "@/config/platforms";
import { api } from "@/services/api";
import { usePrefs } from "@/lib/prefs";
import { useAuth } from "@/hooks/auth";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { PageShell } from "@/design-system/patterns/PageShell";
import { Workspace } from "@/design-system/patterns/Workspace";
import { ReviewList } from "@/design-system/patterns/Reviews";
import { Button } from "@/design-system/ui/Button";
import { Input, Select } from "@/design-system/ui/Form";
import { Alert, Badge, Card, EmptyState, Skeleton, Stat, StatusBadge, Table } from "@/design-system/ui/primitives";

function exportCsv(rows) {
  // Une cellule commençant par = + - @ serait exécutée par un tableur : on la neutralise.
  const cell = (v) => { const s = String(v ?? ""); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  const url = URL.createObjectURL(new Blob([`﻿${rows.map((r) => r.map(cell).join(",")).join("\n")}`], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url; a.download = "reservations.csv"; a.click();
  URL.revokeObjectURL(url);
}
function Settings({ data, reload }) {
  const { t, money } = usePrefs();
  const [f, setF] = useState(data.settings);
  const [a, setA] = useState({ firstName: "", lastName: "", email: "", password: "" });
  const [run, busy] = useAction();
  const x = data.finance;
  return <div className="grid gap-6"><div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">{[["Volume payé", money(x.gross)], ["Commission nette", money(x.commission - x.commissionRefunded)], ["Remboursé", money(x.refunded)], ["Paiements", x.payments]].map(([l, v]) => <Stat key={l} icon="chart" label={t(l)} value={v} />)}</div><div className="grid gap-6 xl:grid-cols-2">
    <Card className="p-4 sm:p-6"><form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.put("/admin/settings", f), "Réglages enregistrés")) reload(); }}><p className="font-display text-xl text-ink">{t("Réglages")}</p>{[["commission_pct", "Commission (%)"], ["refund_full_days", "Remboursement total si annulé (jours avant)"], ["refund_partial_days", "Remboursement partiel si annulé (jours avant)"], ["refund_partial_pct", "Part remboursée (%)"]].map(([k, l]) => <Input key={k} label={t(l)} type="number" min="0" step="any" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />)}<p className="text-sm font-semibold text-ink">{t("Taux de change (pour 1 FCFA)")}</p><div className="grid grid-cols-2 gap-3">{Object.keys(f.rates).filter((k) => k !== "XAF").map((k) => <Input key={k} label={k} type="number" step="any" min="0" value={f.rates[k]} onChange={(e) => setF({ ...f, rates: { ...f.rates, [k]: e.target.value } })} />)}</div><Button type="submit" loading={busy}>{t("Enregistrer")}</Button></form></Card>
    <Card className="h-fit p-6"><form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.post("/admin/admins", a), "Administrateur créé")) { setA({ firstName: "", lastName: "", email: "", password: "" }); reload(); } }}><p className="font-display text-xl text-ink">{t("Nouvel administrateur")}</p>{[["firstName", "Prénom"], ["lastName", "Nom"], ["email", "E-mail", "email"], ["password", "Mot de passe", "password"]].map(([k, l, type]) => <Input key={k} label={t(l)} type={type} value={a[k]} onChange={(e) => setA({ ...a, [k]: e.target.value })} required />)}<Button type="submit" loading={busy}>{t("Créer")}</Button></form></Card>
  </div></div>;
}
export default function AdminPage() {
  const { user, ready, isAdmin } = useAuth();
  const { t, date, money } = usePrefs();
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(""), [platform, setPlatform] = useState("");
  const { data, error, reload } = useAsync(() => api.get("/admin"), `admin:${user?.id}`, isAdmin);
  const [run, busy] = useAction();
  if (!user) return ready ? <Navigate to="/connexion?next=/admin" replace /> : null;
  if (!isAdmin) return <Navigate to="/" replace />;
  const doIt = async (fn, msg, ask) => { if (ask && !window.confirm(t(ask))) return; if (await run(fn, msg)) reload(); };
  const pending = data?.kyc.filter((k) => k.status === "PENDING").length;
  const groups = [
    ["Suivi", [["overview", "Vue d'ensemble", "grid"], ["bookings", "Réservations", "calendar"], ["contact", "Messages reçus", "mail"]]],
    ["Contrôle", [["kyc", "Vérifications", "shield", pending], ["users", "Utilisateurs", "users"], ["offers", "Annonces", "house"], ["reviews", "Avis", "star"]]],
    ["Plateforme", [data?.settings && ["settings", "Finance et réglages", "settings"], ["log", "Journal", "file"]]],
  ];
  const tabs = groups.flatMap(([, i]) => i).filter(Boolean);
  const tab = tabs.some(([id]) => id === sp.get("tab")) ? sp.get("tab") : "overview";
  const hit = (s) => s.toLowerCase().includes(q.toLowerCase());
  const btn = (label, fn, variant = "ghost") => <Button key={label} size="sm" variant={variant} disabled={busy} onClick={fn}>{t(label)}</Button>;
  const search = <div className="mb-4 grid gap-3 sm:grid-cols-2"><Input aria-label={t("Recherche")} icon="search" placeholder={t("Recherche")} value={q} onChange={(e) => setQ(e.target.value)} />{tab !== "users" && <Select aria-label={t("Service")} placeholder={t("Tous les services")} value={platform} onChange={(e) => setPlatform(e.target.value)} options={PLATFORM_IDS.map((id) => ({ value: id, label: PLATFORMS[id].name }))} />}</div>;
  return (
    <PageShell><Workspace title={t("Administration")} subtitle={t(user.role)} groups={groups} value={tab} onChange={(id) => { setQ(""); setSp({ tab: id }); }}>
      {error && <Alert>{t(error.message)}</Alert>}
      {!data ? <Skeleton className="h-64" /> : <>
        {tab === "overview" && <div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4"><Stat icon="users" label={t("Utilisateurs")} value={data.users.length} onClick={() => setSp({ tab: "users" })} /><Stat icon="house" label={t("Annonces")} value={data.offers.length} onClick={() => setSp({ tab: "offers" })} /><Stat icon="shield" label={t("Demandes en attente")} value={pending} onClick={() => setSp({ tab: "kyc" })} /><Stat icon="star" label={t("Avis")} value={data.reviews.length} onClick={() => setSp({ tab: "reviews" })} /></div>}
        {tab === "users" && <>{search}<Table empty={t("Aucun résultat")} head={[t("Nom"), t("Contact"), t("Rôle"), t("Réservations"), t("Actions")]} rows={data.users.filter((u) => hit(`${u.firstName} ${u.lastName} ${u.email}`)).map((u) => ({ key: u.id, actions: true, cells: [`${u.firstName} ${u.lastName}`, <span key="c">{u.email}<br />{u.phone}</span>, <span key="r">{t(u.role === "CLIENT" && u.isHost ? "HOTE" : u.role)} {u.suspended && <Badge tone="danger">{t("Suspendu")}</Badge>}</span>, data.bookings.filter((b) => b.client.id === u.id).length, u.id === user.id || u.role === "SUPERADMIN" || (u.role === "ADMIN" && user.role !== "SUPERADMIN") ? "—" : <div key="a" className="flex flex-wrap gap-1">{btn(u.suspended ? "Réactiver" : "Suspendre", () => doIt(() => api.post(`/admin/users/${u.id}/suspend`, { suspended: !u.suspended }), "Compte modifié"))}{u.role !== "PDG" && btn("Supprimer", () => doIt(() => api.del(`/admin/users/${u.id}`), "Compte supprimé", "Supprimer ce compte ? Ses réservations seront annulées et remboursées."))}</div>] }))} /></>}
        {tab === "offers" && <>{search}<Table empty={t("Aucune annonce")} head={[t("Annonce"), t("Service"), t("Hôtel ou hôte"), t("Statut"), t("Actions")]} rows={data.offers.filter((o) => hit(`${o.title} ${o.city} ${o.host}`) && (!platform || o.platform === platform)).map((o) => ({ key: o.id, actions: true, cells: [<span key="t">{o.title}<span className="block text-xs text-muted">{o.city}</span></span>, PLATFORMS[o.platform].name, o.host, <Badge key="s" tone={o.status === "active" ? "success" : "danger"}>{t({ active: "Disponible", inactive: "Indisponible", disabled: "Désactivée" }[o.status])}</Badge>, <div key="a" className="flex flex-wrap gap-1">{btn(o.status === "disabled" ? "Réactiver" : "Désactiver", () => doIt(() => api.post(`/admin/offers/${o.id}/status`, { disabled: o.status !== "disabled" }), "Statut modifié"))}{btn("Supprimer", () => doIt(() => api.del(`/admin/offers/${o.id}`), "Annonce supprimée", "Supprimer cette annonce ? Les réservations seront annulées et remboursées."))}</div>] }))} /></>}
        {tab === "kyc" && (data.kyc.length ? <div className="grid gap-4">{data.kyc.map((k) => <Card key={k.id} className="grid gap-3 p-5 text-sm text-ink"><p className="flex flex-wrap items-center gap-3"><strong>{k.fullName}</strong><Badge tone={{ PENDING: "accent", APPROVED: "success", REJECTED: "danger" }[k.status]}>{t({ PENDING: "En attente", APPROVED: "Approuvée", REJECTED: "Refusée" }[k.status])}</Badge><span className="text-muted">{date(k.createdAt)}</span></p><p>{k.email} · {k.phone} · {t(k.docType)} {k.docNumber}{k.payProvider && ` · ${k.payProvider} ${k.payAccount}`}</p><p className="flex flex-wrap gap-3">{k.files.map((f, i) => <a key={f} href={f} target="_blank" rel="noreferrer" className="text-primary underline">{t("Pièce {n}", { n: i + 1 })}</a>)}</p>{k.reason && <p className="text-muted">{t("Motif :")} {t(k.reason)}</p>}{k.status === "PENDING" && <div className="flex gap-2">{btn("Approuver", () => doIt(() => api.post(`/admin/kyc/${k.id}`, { approve: true }), "Hôte approuvé"), "primary")}{btn("Refuser", () => { const reason = window.prompt(t("Motif du refus (facultatif)")); if (reason !== null) doIt(() => api.post(`/admin/kyc/${k.id}`, { approve: false, reason }), "Demande refusée"); }, "outline")}</div>}</Card>)}</div> : <EmptyState icon="shield" title={t("Aucune demande")} />)}
        {tab === "reviews" && <ReviewList reviews={data.reviews} showTarget onDelete={(r) => doIt(() => api.del(`/admin/reviews/${r.id}`), "Avis supprimé", "Supprimer cet avis ?")} />}
        {tab === "bookings" && <>{search}<Button className="mb-4" variant="outline" size="sm" icon="download" onClick={() => exportCsv([["id", "service", "client", "logement", "debut", "fin", "total", "statut"], ...data.bookings.map((b) => [b.id, b.platform, b.client.name, b.title, b.startDate, b.endDate, b.total ?? "", b.status])])}>{t("Exporter en CSV")}</Button><Table empty={t("Aucune réservation")} head={["#", t("Service"), t("Voyageur"), t("Logement"), t("Dates"), t("Montant"), t("Statut")]} rows={data.bookings.filter((b) => hit(`${b.client.name} ${b.title}`) && (!platform || b.platform === platform)).map((b) => ({ key: b.id, cells: [b.id, PLATFORMS[b.platform].name, b.client.name, t(b.title), `${date(b.startDate)} → ${date(b.endDate)}`, b.total === null ? t("Gratuit") : money(b.total), <StatusBadge key="s" status={b.status} />] }))} /></>}
        {tab === "contact" && <Table empty={t("Aucun message")} head={[t("Date"), t("Nom"), t("Sujet"), t("Message")]} rows={data.contact.map((c) => ({ key: c.id, cells: [date(c.createdAt), <span key="n">{c.name}<br />{c.email}</span>, c.subject, c.message] }))} />}
        {tab === "log" && <Table empty={t("Aucune action")} head={[t("Date"), t("Administrateur"), t("Action"), t("Cible"), t("Détails")]} rows={data.log.map((l) => ({ key: l.id, cells: [date(l.createdAt), l.admin, t(l.action), l.target, l.details] }))} />}
        {tab === "settings" && <Settings data={data} reload={reload} />}
      </>}
    </Workspace></PageShell>
  );
}
