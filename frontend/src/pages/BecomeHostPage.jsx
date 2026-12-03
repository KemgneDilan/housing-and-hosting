import { useState } from "react";
import { Navigate } from "react-router-dom";
import { api } from "@/services/api";
import { usePrefs } from "@/lib/prefs";
import { useAuth } from "@/hooks/auth";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { PageShell } from "@/design-system/patterns/PageShell";
import { FeatureGrid } from "@/design-system/patterns/FeatureGrid";
import { FileInput, Input, Select } from "@/design-system/ui/Form";
import { Alert, Card, Container, EmptyState } from "@/design-system/ui/primitives";
import { Button } from "@/design-system/ui/Button";

const WHY = [{ icon: "shield", title: "Confiance", text: "Un profil vérifié rassure les voyageurs." }, { icon: "users", title: "Rencontres", text: "Accueillez des voyageurs du monde entier." }, { icon: "wallet", title: "Un seul dossier", text: "Une vérification suffit pour House Renting et Room Renting." }];
export default function BecomeHostPage() {
  const { user, ready, refresh } = useAuth();
  const { t, date } = usePrefs();
  const { data, reload } = useAsync(() => api.get("/kyc"), `kyc:${user?.id}:${user?.kycStatus}`, !!user);
  const [f, setF] = useState({ fullName: "", docType: "Carte nationale d'identité", docNumber: "", phone: user?.phone ?? "", payProvider: "", payAccount: "", files: [], accept: false });
  const [run, busy] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (!user) return ready ? <Navigate to="/connexion?next=/devenir-hote" replace /> : null;
  const r = data?.request;
  return (
    <PageShell><Container className="max-w-4xl py-5 sm:py-10">
      <h1 className="mb-4 font-display text-2xl sm:mb-8 sm:text-4xl font-semibold text-ink">{t("Devenir hôte")}</h1>
      {user.isHost ? <EmptyState icon="badge-check" title={t("Vous êtes hôte !")} text={t("Vous pouvez publier vos logements.")} action={<Button href="/gestion">{t("Espace gestion")}</Button>} />
        : user.role !== "CLIENT" ? <Alert tone="info">{t("Seuls les comptes voyageurs peuvent devenir hôtes")}</Alert>
        : r?.status === "PENDING" ? <EmptyState icon="clock" title={t("Demande en cours d'examen")} text={t("Envoyée le {d}. Vous recevrez une notification.", { d: date(r.createdAt) })} action={<Button variant="outline" onClick={() => { refresh(); reload(); }}>{t("Actualiser")}</Button>} />
        : (
          <div className="grid gap-8">
            {r?.status === "REJECTED" && <Alert>{t("Demande refusée.")} {t(r.reason)} {t("Vous pouvez envoyer une nouvelle demande.")}</Alert>}
            <FeatureGrid features={WHY} />
            <Card className="p-4 sm:p-6"><form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.post("/kyc", f), "Demande envoyée")) { await refresh(); reload(); } }}>
              <div className="grid gap-4 sm:grid-cols-2"><Input label={t("Nom complet")} value={f.fullName} onChange={set("fullName")} required /><Input label={t("Téléphone")} type="tel" value={f.phone} onChange={set("phone")} required /><Select label={t("Document")} value={f.docType} onChange={set("docType")} options={["Carte nationale d'identité", "Passeport", "Permis de conduire"].map((d) => ({ value: d, label: t(d) }))} /><Input label={t("Numéro du document")} value={f.docNumber} onChange={set("docNumber")} required /><Select label={t("Compte pour recevoir vos gains")} placeholder={t("Aucun (accueil gratuit)")} value={f.payProvider} onChange={set("payProvider")} options={["Orange Money", "MTN Mobile Money"].map((v) => ({ value: v, label: v }))} />{f.payProvider && <Input label={t("Numéro du compte")} value={f.payAccount} onChange={set("payAccount")} required />}</div>
              <FileInput label={t("Photos de votre pièce d'identité")} hint={t("3 Mo maximum. Visible uniquement par les administrateurs.")} max={3} value={f.files} onChange={(files) => setF({ ...f, files })} isPrivate />
              <label className="flex items-start gap-2 text-sm text-ink"><input type="checkbox" className="mt-1" checked={f.accept} onChange={(e) => setF({ ...f, accept: e.target.checked })} />{t("J'accepte les conditions d'utilisation et la vérification de mon identité.")}</label>
              <Button type="submit" loading={busy}>{t("Envoyer ma demande")}</Button>
            </form></Card>
          </div>
        )}
    </Container></PageShell>
  );
}
