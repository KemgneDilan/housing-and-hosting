// Photos, vidéos et pièces d'identité envoyées par les utilisateurs.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DATA_DIR, all, get, insert } from "./db.js";
import { fail, need } from "./http.js";
import { isAdmin } from "./users.js";

const MAX = { "image/jpeg": 3, "image/png": 3, "image/webp": 3, "application/pdf": 3, "video/mp4": 15, "video/webm": 15 };
const MAGIC = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8, "image/png": (b) => b.subarray(1, 4).toString() === "PNG",
  "image/webp": (b) => b.subarray(8, 12).toString() === "WEBP", "application/pdf": (b) => b.subarray(0, 4).toString() === "%PDF",
  "video/mp4": (b) => b.subarray(4, 8).toString() === "ftyp", "video/webm": (b) => b.readUInt32BE(0) === 0x1a45dfa3,
};
const file = (id) => path.join(DATA_DIR, "files", id);
export const ID = /^[0-9a-f]{32}$/;

export function saveFile(user, type, body, isPrivate) {
  need(Object.hasOwn(MAX, type), "Type de fichier non accepté");
  need(Buffer.isBuffer(body) && body.length > 12 && MAGIC[type](body), "Fichier illisible");
  if (body.length > MAX[type] * 1024 * 1024) fail(413, "Fichier trop lourd ({n} Mo maximum)", { n: MAX[type] });
  if (get("SELECT COUNT(*) AS n FROM files WHERE user_id = ?", user.id).n >= 300) fail(429, "Trop de fichiers envoyés");
  const id = randomBytes(16).toString("hex");
  writeFileSync(file(id), body);
  insert("files", { id, user_id: user.id, type, private: isPrivate ? 1 : 0 });
  return { url: `/api/files/${id}` };
}
export function sendFile(id, user, res) {
  const f = ID.test(id) && get("SELECT * FROM files WHERE id = ?", id);
  if (!f) fail(404, "Fichier introuvable");
  if (f.private && !(user && (user.id === f.user_id || isAdmin(user) || sharedWith(id, user)))) fail(404, "Fichier introuvable");
  res.set({ "Content-Type": f.type, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": f.private ? "private, no-store" : "public, max-age=86400" });
  res.send(readFileSync(file(id)));
}
/** Une pièce jointe à une réservation est visible par l'hôte de l'offre. */
const sharedWith = (id, user) => all("SELECT b.attachments FROM bookings b JOIN offers o ON o.id = b.offer_id WHERE o.owner_id = ?", user.id).some((b) => b.attachments.includes(id));
/** Un utilisateur ne peut joindre que ses propres fichiers. */
export function checkFiles(urls, user) {
  for (const u of urls.filter((x) => x.startsWith("/api/files/"))) {
    const id = u.slice(11);
    const f = ID.test(id) && get("SELECT user_id, private FROM files WHERE id = ?", id);
    need(f && (f.user_id === user.id || !f.private), "Fichier inconnu");
  }
}
