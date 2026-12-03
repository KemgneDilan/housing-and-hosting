// Langue, mode sombre et devise : une seule implémentation pour tous les services.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { EN } from "@/i18n/en";
import { api } from "@/services/api";

const Prefs = createContext(null);
export const CURRENCIES = [["XAF", "FCFA"], ["EUR", "€"], ["USD", "$"], ["NGN", "₦"], ["KES", "KSh"]];
const ROLES = { CLIENT: "Voyageur", HOTE: "Hôte", DIRECTEUR: "Directeur", PDG: "PDG", ADMIN: "Administrateur", SUPERADMIN: "Super-administrateur" };
const load = (k, d) => { try { return localStorage.getItem(`hh-${k}`) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(`hh-${k}`, v); } catch { /* navigation privée */ } };

export function PrefsProvider({ children }) {
  const [lang, setL] = useState(() => (load("lang", "fr") === "en" ? "en" : "fr"));
  const [dark, setD] = useState(() => load("dark", window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "1" : "0") === "1");
  const [currency, setC] = useState(() => { const c = load("currency", "XAF"); return CURRENCIES.some(([k]) => k === c) ? c : "XAF"; });
  const [rates, setRates] = useState({ XAF: 1 });
  useEffect(() => { api.get("/settings").then((r) => setRates(r.rates)).catch(() => {}); }, []);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.style.colorScheme = dark ? "dark" : "light"; }, [lang, dark]);

  /** t("Bonjour {name}", { name }) : le texte français sert de clé. */
  const t = useCallback((s, p) => {
    if (import.meta.env.DEV && lang === "en" && s && !(s in EN)) (window.__missing ??= new Set()).add(s);
    let out = (lang === "en" ? EN[s] : ROLES[s]) || s || "";
    if (p) for (const [k, v] of Object.entries(p)) out = out.replaceAll(`{${k}}`, v);
    return out;
  }, [lang]);
  const value = useMemo(() => {
    const locale = lang === "fr" ? "fr-FR" : "en-GB";
    return {
      t, lang, dark, currency, locale,
      setLang: (v) => { setL(v); save("lang", v); },
      setDark: (v) => { setD(v); save("dark", v ? "1" : "0"); },
      setCurrency: (v) => { setC(v); save("currency", v); },
      /** Montant stocké en FCFA, affiché dans la devise choisie. */
      money: (xaf) => {
        const c = rates[currency] ? currency : "XAF";
        const d = c === "XAF" ? 0 : 2;
        return `${((xaf ?? 0) * (rates[c] ?? 1)).toLocaleString(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/ /g, " ")} ${CURRENCIES.find(([k]) => k === c)[1]}`;
      },
      date: (iso, opts = { day: "numeric", month: "short", year: "numeric" }) => {
        if (!iso) return "—";
        const d = iso.length > 10 ? new Date(iso.includes("T") ? iso : `${iso.replace(" ", "T")}Z`) : new Date(`${iso}T12:00:00`);
        return d.toLocaleDateString(locale, opts);
      },
    };
  }, [t, lang, dark, currency, rates]);
  return <Prefs.Provider value={value}>{children}</Prefs.Provider>;
}
export const usePrefs = () => useContext(Prefs);
