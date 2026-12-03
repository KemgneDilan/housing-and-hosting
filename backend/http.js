/** Erreur métier : le message peut contenir {n}, remplacé (et traduit) par le site. */
export class HttpError extends Error {
  constructor(status, message, params) {
    super(message);
    this.status = status;
    this.params = params;
  }
}
export const fail = (status, message, params) => { throw new HttpError(status, message, params); };
export const need = (cond, message, params) => cond || fail(400, message, params);

export const text = (v, max = 5000) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
export const num = (v) => (v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
export const int = (v, min, max, message) => {
  const n = Number(v);
  need(Number.isInteger(n) && n >= min && n <= max, message);
  return n;
};
export const list = (v, max = 40) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 200)).slice(0, max) : []);
export const email = (v) => {
  const e = text(v, 200)?.toLowerCase();
  need(e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e), "Adresse e-mail invalide");
  return e;
};
export const password = (v) => { need(typeof v === "string" && v.length >= 8 && v.length <= 200, "Le mot de passe doit contenir au moins 8 caractères"); return v; };
