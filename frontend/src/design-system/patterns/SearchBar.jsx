import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { query } from "@/services/api";
import { usePrefs } from "@/lib/prefs";
import { useRequiredPlatform } from "@/theme/ThemeScope";
import { addDays, toISODate } from "@shared/format.js";
import { Button } from "@/design-system/ui/Button";

export function SearchBar({ cities }) {
  const p = useRequiredPlatform();
  const { t } = usePrefs();
  const navigate = useNavigate();
  const [f, setF] = useState({ q: "", city: "", from: "", to: "", guests: "" });
  const [more, setMore] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const today = toISODate(new Date());
  const cell = "h-11 w-full min-w-0 rounded-control bg-surface-alt px-3 text-sm text-ink";
  const extra = more ? "grid" : "hidden sm:grid";
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); const { from, to, ...r } = f; navigate(`/${p.id}/offres${query(from && to > from ? f : r)}`); }} className="grid w-full gap-2 rounded-card bg-card p-3 text-left text-ink shadow-xl">
      <div className="grid gap-2 sm:grid-cols-2">
        <input aria-label={t("Recherche")} value={f.q} onChange={set("q")} placeholder={t(p.searchPlaceholder)} className={cell} />
        <select aria-label={t("Ville")} value={f.city} onChange={set("city")} className={cell}><option value="">{t("Toutes les villes")}</option>{cities.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <div className={`${extra} grid-cols-2 gap-2 sm:grid-cols-3`}>
        <label className="grid gap-1 text-xs text-muted">{t("Arrivée")}<input type="date" min={today} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value, to: f.to > e.target.value ? f.to : addDays(e.target.value || today, 1) })} className={cell} /></label>
        <label className="grid gap-1 text-xs text-muted">{t("Départ")}<input type="date" min={f.from ? addDays(f.from, 1) : today} value={f.to} onChange={set("to")} className={cell} /></label>
        <label className="col-span-2 grid gap-1 text-xs text-muted sm:col-span-1">{t("Voyageurs")}<input type="number" min="1" value={f.guests} onChange={set("guests")} className={cell} /></label>
      </div>
      {!more && <button type="button" onClick={() => setMore(true)} className="min-h-10 text-sm font-medium text-primary sm:hidden">{t("Ajouter des dates et des voyageurs")}</button>}
      <Button type="submit" icon="search">{t("Rechercher")}</Button>
    </form>
  );
}
