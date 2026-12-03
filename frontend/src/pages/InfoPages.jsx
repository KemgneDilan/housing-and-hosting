import { useState } from "react";
import { Link } from "react-router-dom";
import { ABOUT, SERVICES } from "@/config/content";
import { PLATFORMS } from "@/config/platforms";
import { api } from "@/services/api";
import { usePrefs } from "@/lib/prefs";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { useRequiredPlatform } from "@/theme/ThemeScope";
import { FeatureGrid } from "@/design-system/patterns/FeatureGrid";
import { PageShell } from "@/design-system/patterns/PageShell";
import { Hero } from "@/design-system/patterns/Hero";
import { Alert, Container, Section } from "@/design-system/ui/primitives";
import { Input, Textarea } from "@/design-system/ui/Form";
import { Button } from "@/design-system/ui/Button";

export function AboutPage() {
  const p = useRequiredPlatform();
  const { t } = usePrefs();
  const [title, text] = ABOUT[p.id];
  return <><Hero variant="banner" eyebrow={t("À propos")} title={t(title)} subtitle={t(text)} image={p.hero.image} /><Section title={t("Pourquoi {name}", { name: p.name })}><FeatureGrid features={p.features} /></Section></>;
}
export function ServicesPage() {
  const p = useRequiredPlatform();
  const { t } = usePrefs();
  return <Section eyebrow={p.name} title={t("Nos services")} action={<Button href={`/${p.id}/offres`}>{t("Explorer")}</Button>}><FeatureGrid features={SERVICES[p.id]} /></Section>;
}
export function ContactPage() {
  const { t } = usePrefs();
  const [f, setF] = useState({ name: "", email: "", subject: "", message: "" });
  const [run, busy] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Section title={t("Contact")} subtitle={t("Une question ? Écrivez-nous, nous vous répondrons par e-mail.")}>
      <form className="grid max-w-2xl gap-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.post("/contact", f), "Message envoyé")) setF({ name: "", email: "", subject: "", message: "" }); }}>
        <div className="grid gap-4 sm:grid-cols-2"><Input label={t("Nom")} value={f.name} onChange={set("name")} required /><Input label={t("E-mail")} type="email" value={f.email} onChange={set("email")} required /></div>
        <Input label={t("Sujet")} value={f.subject} onChange={set("subject")} /><Textarea label={t("Message")} value={f.message} onChange={set("message")} required />
        <Button type="submit" loading={busy} icon="send">{t("Envoyer")}</Button>
      </form>
    </Section>
  );
}
export function DestinationsPage() {
  const { t } = usePrefs();
  const { data, error } = useAsync(() => api.get("/destinations"), "dest");
  return (
    <PageShell><Container className="py-5 sm:py-10">
      <h1 className="mb-4 font-display text-2xl sm:mb-8 sm:text-4xl font-semibold text-ink">{t("Destinations populaires")}</h1>
      {error && <Alert>{t(error.message)}</Alert>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data?.destinations.map((d) => (
          <article key={d.city} className="relative flex h-64 items-end overflow-hidden rounded-card"><img src={d.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-black/85 to-transparent" /><div className="relative p-5 text-white"><p className="font-display text-2xl">{d.city}</p><p className="text-sm">{t("{n} logement(s), {h} hôte(s)", { n: d.offers, h: d.hosts })}</p><p className="mt-2 flex flex-wrap gap-2">{d.platforms.map((id) => <Link key={id} to={`/${id}/offres?city=${encodeURIComponent(d.city)}`} className="rounded-full bg-white/25 px-3 py-1 text-xs hover:bg-white/40">{PLATFORMS[id].name}</Link>)}</p></div></article>
        ))}
      </div>
    </Container></PageShell>
  );
}
