// Calcul des nuits et du total : la même règle pour le site et l'API.

/** Vraie date au format AAAA-MM-JJ (le 31 février est refusé). */
export function isDate(d) {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(`${d}T12:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}
export function nightsBetween(start, end) {
  if (!isDate(start) || !isDate(end)) return 0;
  return Math.round((Date.parse(`${end}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86_400_000);
}
export function quote(price, start, end) {
  const nights = nightsBetween(start, end);
  return nights > 0 ? { nights, total: nights * price } : null;
}
/** Acompte de 50 %. */
export const deposit = (total) => Math.round(total * 0.5);
