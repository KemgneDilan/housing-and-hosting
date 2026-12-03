// ============================================================
//  Authentification unifiée — côté serveur.
//  - Mots de passe : scrypt + sel aléatoire (voir password.js).
//  - Session : JWT HS256 signé, stocké dans UN cookie httpOnly
//    `hh_session` (Path=/, SameSite=Lax). Comme les 3 sous-plateformes
//    sont des routes de la MÊME application (même adresse), ce cookie
//    unique les authentifie toutes : c'est le SSO.
// ============================================================

import { createHmac, timingSafeEqual } from "node:crypto";
import { findUserById } from "./users.js";

export const SESSION_COOKIE = "hh_session";
const SESSION_DAYS = Number(process.env.SESSION_DAYS ?? 7);

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s && process.env.NODE_ENV === "production")
    throw new Error("AUTH_SECRET manquant en production");
  return s ?? "dev-only-secret-housing-and-hosting";
}

export { hashPassword, verifyPassword } from "./password.js";

// ── Jetons (JWT HS256) ──────────────────────────────────────

const b64 = (v) => Buffer.from(v).toString("base64url");
const sign = (data) =>
  createHmac("sha256", secret()).update(data).digest("base64url");

export function createToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: user.id,
    role: user.role,
    iat: now,
    exp: now + SESSION_DAYS * 86400,
  };
  const head = `${b64(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64(JSON.stringify(payload))}`;
  return `${head}.${sign(head)}`;
}

export function verifyToken(token) {
  if (!token) return null;
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return null;
  const expected = Buffer.from(sign(`${h}.${p}`));
  const given = Buffer.from(s);
  if (expected.length !== given.length || !timingSafeEqual(expected, given))
    return null;
  try {
    const payload = JSON.parse(Buffer.from(p, "base64url").toString());
    return payload.exp > Date.now() / 1000 ? payload : null;
  } catch {
    return null;
  }
}

// ── Cookie de session ───────────────────────────────────────

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
});

export function startSession(res, user) {
  res.cookie(SESSION_COOKIE, createToken(user), { ...cookieOptions(), maxAge: SESSION_DAYS * 86_400_000 });
}

export function endSession(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

/** Utilisateur courant, lu depuis le cookie de la requête. */
export async function getCurrentUser(req) {
  const prefix = `${SESSION_COOKIE}=`;
  const raw = (req.headers.cookie ?? "").split(/;\s*/).find((c) => c.startsWith(prefix));
  const payload = verifyToken(raw?.slice(prefix.length));
  return payload ? (await findUserById(payload.sub)) : null;
}
