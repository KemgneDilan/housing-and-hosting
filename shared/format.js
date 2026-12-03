// Fonctions de formatage partagées par le front ET le back.

export function formatPrice(amount, currency = "FCFA") {
  return `${Math.round(amount).toLocaleString("fr-FR").replace(/ /g, " ")} ${currency}`;
}

export function formatDate(
  iso,
  opts = { day: "numeric", month: "short", year: "numeric" },
) {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("fr-FR", opts);
}

/** Date locale au format AAAA-MM-JJ. */
export function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(iso, days) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function addMonths(iso, months) {
  const d = new Date(`${iso}T12:00:00`);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  // 31 janvier + 1 mois : on reste sur le dernier jour de février.
  if (d.getDate() !== day) d.setDate(0);
  return toISODate(d);
}

export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}
