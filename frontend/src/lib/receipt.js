import { PLATFORMS } from "@/config/platforms";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Ouvre un reçu imprimable (ou enregistrable en PDF). */
export function printReceipt(b, user, { t, money, date, lang }) {
  const rows = [["Réservation", `#${b.id}`], ["Voyageur", `${user.firstName} ${user.lastName}`], ["Logement", t(b.title)], ["Hôtel ou hôte", b.host], ["Ville", b.city], ["Arrivée", date(b.startDate)], ["Départ", date(b.endDate)], ["Nuits", b.nights], ["Voyageurs", b.guests],
    ...(b.total !== null ? [["Total", money(b.total)], ["Payé", money(b.paid)], ...(b.total > b.paid ? [["Reste à régler", money(b.total - b.paid)]] : [])] : [["Type", t("Échange gratuit")]])];
  const html = `<!doctype html><html lang="${lang}"><meta charset="utf-8"><title>${esc(t("Reçu"))} ${b.id}</title><style>body{font-family:sans-serif;max-width:600px;margin:40px auto;color:#222}td{padding:8px;border-bottom:1px solid #ddd}td:last-child{text-align:right;font-weight:600}table{width:100%}</style><h1>${esc(PLATFORMS[b.platform].name)}</h1><h2>${esc(t("Reçu"))}</h2><table>${rows.map(([k, v]) => `<tr><td>${esc(t(k))}</td><td>${esc(v)}</td></tr>`).join("")}</table><p>Housing and Hosting</p></html>`;
  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  const w = window.open(url);
  w?.addEventListener("load", () => w.print());
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
