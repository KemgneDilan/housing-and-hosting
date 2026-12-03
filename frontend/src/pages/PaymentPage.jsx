// Paiement (simulé) : le montant n'apparaît qu'ici pour les services sans prix affichés.
import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { PAY_METHODS } from "@shared/price-units.js";
import { deposit } from "@shared/pricing.js";
import { api } from "@/services/api";
import { usePrefs } from "@/lib/prefs";
import { useAuth } from "@/hooks/auth";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { PageShell } from "@/design-system/patterns/PageShell";
import { Button } from "@/design-system/ui/Button";
import { Icon } from "@/design-system/ui/Icon";
import { Alert, Card, Container, Skeleton } from "@/design-system/ui/primitives";
import { NotFound } from "./NotFoundPage";

const METHODS = { ORANGE: ["Orange Money", "smartphone"], MTN: ["MTN Mobile Money", "smartphone"], CARD: ["Carte bancaire", "credit-card"], CASH: ["Sur place, en espèces", "banknote"], WALLET: ["Mon porte-monnaie", "wallet"] };
export default function PaymentPage() {
  const { id } = useParams();
  const { user, ready } = useAuth();
  const { t, money, date } = usePrefs();
  const navigate = useNavigate();
  const [run, busy] = useAction();
  const [method, setMethod] = useState("ORANGE");
  const [partial, setPartial] = useState(false);
  const { data, error } = useAsync(() => Promise.all([api.get("/bookings"), api.get("/wallet")]), `pay:${id}:${user?.id}`, !!user);
  if (!user) return ready ? <Navigate to={`/connexion?next=/paiement/${id}`} replace /> : null;
  const b = data?.[0].bookings.find((x) => x.id === Number(id));
  if (data && !b) return <PageShell><NotFound /></PageShell>;
  if (b && b.status !== "UNPAID") return <Navigate to={`/compte?nouvelle=${b.id}`} replace />;
  const kamer = b?.platform === "house-renting";
  const amount = b && (partial && method !== "CASH" ? deposit(b.total) : b.total);
  const option = (on, pick, children) => <button type="button" aria-pressed={on} onClick={pick} className={`flex w-full items-center gap-3 rounded-control border-2 p-4 text-left text-sm text-ink ${on ? "border-primary bg-surface-alt" : "border-line"}`}>{children}</button>;
  return (
    <PageShell platform={b?.platform}><Container className="max-w-2xl py-5 sm:py-10">
      <h1 className="mb-4 font-display text-2xl sm:text-4xl font-semibold text-ink">{t("Paiement")}</h1>
      {error && <Alert>{t(error.message)}</Alert>}
      {!b ? <Skeleton className="h-64" /> : (
        <div className="grid gap-6">
          <Card className="flex gap-4 p-4"><img src={b.image} alt="" className="size-24 rounded-control object-cover" /><div className="text-sm text-muted"><p className="font-display text-xl text-ink">{t(b.title)}</p><p>{b.host} · {b.city}</p><p>{date(b.startDate)} → {date(b.endDate)} · {t("{n} nuit(s)", { n: b.nights })}</p><p className="mt-1 text-base font-semibold text-ink">{money(b.total)}</p></div></Card>
          <Card className="grid gap-2 p-5"><p className="mb-1 font-semibold text-ink">{t("Moyen de paiement")}</p>{PAY_METHODS[b.platform].map((m) => <div key={m}>{option(method === m, () => setMethod(m), <><Icon name={METHODS[m][1]} className="text-primary" /><span>{t(METHODS[m][0])}{m === "WALLET" && <span className="block text-xs text-muted">{t("Solde")} : {money(data[1].balance)}</span>}</span></>)}</div>)}</Card>
          {kamer && method !== "CASH" && <Card className="grid gap-2 p-5 sm:grid-cols-2">{option(!partial, () => setPartial(false), <span>{t("Payer la totalité")}<span className="block text-muted">{money(b.total)}</span></span>)}{option(partial, () => setPartial(true), <span>{t("Acompte de 50 %")}<span className="block text-muted">{money(deposit(b.total))}, {t("le reste à l'arrivée")}</span></span>)}</Card>}
          {b.policy && <Alert tone="info">{b.policy}</Alert>}
          <Button size="lg" block loading={busy} onClick={async () => { if (await run(() => api.post(`/bookings/${b.id}`, { action: "pay", method, partial }), method === "CASH" ? "Réservation confirmée" : "Paiement accepté")) navigate(`/compte?nouvelle=${b.id}`); }}>{method === "CASH" ? t("Confirmer, je paie sur place") : t("Payer {a}", { a: money(amount) })}</Button>
          <p className="text-center text-xs text-muted">{t("Version de démonstration : aucun argent réel ne circule.")}</p>
          <Button variant="ghost" href="/compte">{t("Payer plus tard")}</Button>
        </div>
      )}
    </Container></PageShell>
  );
}
