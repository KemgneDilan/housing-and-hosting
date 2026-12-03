// Tous les appels à l'API passent par ici. La session est un cookie, invisible du code.
export class ApiError extends Error {
  constructor(status, message, params) { super(message); this.status = status; this.params = params; }
}
async function request(method, url, body, raw) {
  let res;
  try {
    res = await fetch(`/api${url}`, {
      method, credentials: "same-origin", cache: "no-store",
      headers: raw ? { "Content-Type": raw } : body ? { "Content-Type": "application/json" } : undefined,
      body: raw ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new ApiError(0, "Impossible de joindre le serveur. Vérifiez votre connexion."); }
  if ([502, 503, 504].includes(res.status)) throw new ApiError(res.status, "Le service ne répond pas pour le moment. Réessayez dans un instant.");
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? "Erreur inattendue", data?.params);
  return data;
}
export function query(o) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o ?? {})) if (v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length)) p.set(k, Array.isArray(v) ? v.join(",") : String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}
export const api = {
  get: (u, q) => request("GET", u + query(q)),
  post: (u, b) => request("POST", u, b ?? {}),
  patch: (u, b) => request("PATCH", u, b),
  put: (u, b) => request("PUT", u, b ?? {}),
  del: (u) => request("DELETE", u),
  upload: (file, isPrivate) => request("POST", `/files${isPrivate ? "?private=1" : ""}`, file, file.type || "application/octet-stream").then((r) => r.url),
};
