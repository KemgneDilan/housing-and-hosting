// Photos, vidéos et pièces d'identité envoyées par les utilisateurs.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { all, get, insert } from "./db.js";
import { fail, need } from "./http.js";
import { isAdmin } from "./users.js";

const MAX = { "image/jpeg": 3, "image/png": 3, "image/webp": 3, "application/pdf": 3, "video/mp4": 4, "video/webm": 4 };
const MAGIC = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8, "image/png": (b) => b.subarray(1, 4).toString() === "PNG",
  "image/webp": (b) => b.subarray(8, 12).toString() === "WEBP", "application/pdf": (b) => b.subarray(0, 4).toString() === "%PDF",
  "video/mp4": (b) => b.subarray(4, 8).toString() === "ftyp", "video/webm": (b) => b.readUInt32BE(0) === 0x1a45dfa3,
};
// Anciens fichiers rangés sur le disque du PC.
const oldFile = (id) => readFileSync(path.join(process.env.DATA_DIR ?? path.join(import.meta.dirname, "data"), "files", id));
export const ID = /^[0-9a-f]{32}$/;

export async function saveFile(user, type, body, isPrivate) {
  need(Object.hasOwn(MAX, type), "Type de fichier non accepté");
  need(Buffer.isBuffer(body) && body.length > 12 && MAGIC[type](body), "Fichier illisible");
  if (body.length > MAX[type] * 1024 * 1024) fail(413, "Fichier trop lourd ({n} Mo maximum)", { n: MAX[type] });
  if ((await get("SELECT COUNT(*) AS n FROM files WHERE user_id = ?", user.id)).n >= 100) fail(429, "Trop de fichiers envoyés");
  const id = randomBytes(16).toString("hex");
  (await insert("files", { id, user_id: user.id, type, private: isPrivate ? 1 : 0, data: new Uint8Array(body) }));
  return { url: `/api/files/${id}` };
}
export async function sendFile(id, user, res) {
  const f = ID.test(id) && (await get("SELECT * FROM files WHERE id = ?", id));
  if (!f) fail(404, "Fichier introuvable");
  if (f.private && !(user && (user.id === f.user_id || isAdmin(user) || (await sharedWith(id, user))))) fail(404, "Fichier introuvable");
  res.set({ "Content-Type": f.type, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": f.private ? "private, no-store" : "public, max-age=31536000, immutable" });
  res.send(f.data ? Buffer.from(f.data) : oldFile(id));
}
/** Une pièce jointe à une réservation est visible par l'hôte de l'offre. */
const sharedWith = async (id, user) => (await all("SELECT b.attachments FROM bookings b JOIN offers o ON o.id = b.offer_id WHERE o.owner_id = ?", user.id)).some((b) => b.attachments.includes(id));
/** Un utilisateur ne peut joindre que ses propres fichiers. */
export async function checkFiles(urls, user) {
  for (const u of urls.filter((x) => x.startsWith("/api/files/"))) {
    const id = u.slice(11);
    const f = ID.test(id) && (await get("SELECT user_id, private FROM files WHERE id = ?", id));
    need(f && (f.user_id === user.id || !f.private), "Fichier inconnu");
  }
}
