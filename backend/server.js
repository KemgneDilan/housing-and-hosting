// API unique de Housing and Hosting.
import { existsSync } from "node:fs";
import path from "node:path";
import express from "express";
import { all, get, insert, run, tx, update } from "./db.js";
import { endSession, getCurrentUser, hashPassword, startSession, verifyPassword } from "./auth.js";
import { HttpError, email, fail, int, list, need, num, password, text } from "./http.js";
import * as U from "./users.js";
import * as O from "./offers.js";
import * as B from "./bookings.js";
import { saveFile, sendFile, checkFiles } from "./files.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "200kb" }));

const me = (req) => getCurrentUser(req) ?? fail(401, "Connexion requise");
/** Route réservée aux personnes connectées. */
const auth = (fn) => (req, res) => { const u = me(req); res.json(fn(u, req) ?? { ok: true }); };
const open = (fn) => (req, res) => res.json(fn(req, getCurrentUser(req)) ?? { ok: true });
const admin = (fn) => auth((u, req) => { U.requireAdmin(u); return fn(u, req); });
const superAdmin = (fn) => auth((u, req) => { U.requireRole(u, "SUPERADMIN"); return fn(u, req); });
const pdg = (fn) => auth((u, req) => { U.requireRole(u, "PDG"); return fn(u, req); });
const id = (req) => int(req.params.id, 1, Number.MAX_SAFE_INTEGER, "Identifiant invalide");
app.use((req, _res, next) => { req.body ??= {}; next(); });

// ── Comptes ─────────────────────────────────────────────────
const emailFree = (e, except = 0) => { if (get("SELECT 1 FROM users WHERE email = ? AND id <> ?", e, except)) fail(409, "Un compte existe déjà avec cet e-mail"); return e; };
const phoneOf = (v, except = 0) => {
  const p = text(v, 30)?.replace(/[\s+().-]/g, "");
  if (!p) return null;
  need(/^\d{6,15}$/.test(p), "Numéro de téléphone invalide");
  if (get("SELECT 1 FROM users WHERE phone = ? AND id <> ?", p, except)) fail(409, "Ce numéro de téléphone est déjà utilisé");
  return p;
};
app.post("/api/auth/register", (req, res) => {
  const b = req.body, first_name = text(b.firstName, 60), last_name = text(b.lastName, 60);
  need(first_name && last_name, "Prénom et nom obligatoires");
  const uid = insert("users", { first_name, last_name, email: emailFree(email(b.email)), phone: phoneOf(b.phone), city: text(b.city, 80) ?? null, password_hash: hashPassword(password(b.password)) });
  const user = U.findUserById(Number(uid));
  startSession(res, user);
  res.status(201).json({ user });
});
app.post("/api/auth/login", (req, res) => {
  const login = text(req.body.email, 200), pw = req.body.password;
  need(login && typeof pw === "string" && pw, "E-mail et mot de passe obligatoires");
  const r = get("SELECT * FROM users WHERE email = ? AND deleted = 0", login) ?? get("SELECT * FROM users WHERE phone = ? AND deleted = 0", login.replace(/[\s+().-]/g, ""));
  if (!r || !verifyPassword(pw, r.password_hash)) fail(401, "Identifiant ou mot de passe incorrect");
  if (r.suspended) fail(403, "Ce compte est suspendu");
  const user = U.publicUser(r);
  startSession(res, user);
  res.json({ user });
});
app.post("/api/auth/logout", (_q, res) => { endSession(res); res.json({ ok: true }); });
app.get("/api/auth/me", (req, res) => res.json({ user: getCurrentUser(req) }));
app.patch("/api/auth/me", auth((u, req) => {
  const b = req.body, row = {};
  if (b.firstName !== undefined) need(row.first_name = text(b.firstName, 60), "Prénom et nom obligatoires");
  if (b.lastName !== undefined) need(row.last_name = text(b.lastName, 60), "Prénom et nom obligatoires");
  if (b.email !== undefined) row.email = emailFree(email(b.email), u.id);
  if (b.phone !== undefined) row.phone = phoneOf(b.phone, u.id);
  for (const [k, c] of [["city", "city"], ["address", "address"], ["gender", "gender"], ["birthDate", "birth_date"], ["bio", "bio"]]) if (b[k] !== undefined) row[c] = text(b[k], 500) ?? null;
  if (b.interests !== undefined) row.interests = JSON.stringify(list(b.interests, 20));
  update("users", u.id, row);
  return { user: U.findUserById(u.id) };
}));
app.put("/api/auth/password", auth((u, req) => {
  if (!verifyPassword(String(req.body.current ?? ""), get("SELECT password_hash AS h FROM users WHERE id = ?", u.id).h)) fail(400, "Ancien mot de passe incorrect");
  update("users", u.id, { password_hash: hashPassword(password(req.body.next)) });
}));

// ── Fichiers ────────────────────────────────────────────────
app.post("/api/files", (req, _res, next) => { me(req); next(); }, express.raw({ type: () => true, limit: "16mb" }), (req, res) => {
  res.status(201).json(saveFile(me(req), (req.headers["content-type"] ?? "").split(";")[0], req.body, req.query.private === "1"));
});
app.get("/api/files/:id", (req, res) => sendFile(req.params.id, getCurrentUser(req), res));

// ── Réglages publics et contact ─────────────────────────────
app.get("/api/settings", open(() => ({ rates: U.setting("rates") })));
app.post("/api/contact", open((req) => {
  const b = req.body;
  insert("contact_messages", { name: text(b.name, 100) ?? fail(400, "Nom obligatoire"), email: email(b.email), subject: text(b.subject, 200) ?? "", message: text(b.message) ?? fail(400, "Message obligatoire") });
}));
app.get("/api/destinations", open(() => ({
  destinations: all(`SELECT city, COUNT(*) AS offers, COUNT(DISTINCT COALESCE(hotel_id, owner_id)) AS hosts, GROUP_CONCAT(DISTINCT platform) AS platforms FROM offers WHERE status='active' AND parent_id IS NULL GROUP BY city ORDER BY offers DESC`)
    .map((d) => ({ ...d, platforms: d.platforms.split(","), image: JSON.parse(get("SELECT images FROM offers WHERE city = ? AND status='active' AND platform <> 'hotelhub' ORDER BY rating DESC", d.city)?.images ?? get("SELECT images FROM offers WHERE city = ? AND status='active'", d.city).images)[0] })),
})));

// ── Offres et hôtels ────────────────────────────────────────
app.get("/api/offers", open((req, u) => O.searchOffers(req.query, u)));
app.get("/api/offers/:id", open((req, u) => { B.sweep(); return O.offerDetail(req.params.id, u, req.query); }));
app.post("/api/offers", auth((u, req) => ({ offer: O.createOffer(u, req.body) })));
app.patch("/api/offers/:id", auth((u, req) => ({ offer: O.editOffer(u, req.params.id, req.body) })));
app.delete("/api/offers/:id", auth((u, req) => O.removeOffer(u, req.params.id)));
app.get("/api/hotels", open((req) => ({ hotels: O.listHotels(req.query) })));
app.get("/api/hotels/:id", open((req, u) => { B.sweep(); return O.hotelDetail(req.params.id, req.query, u); }));
app.patch("/api/hotels/:id", auth((u, req) => ({ hotel: O.updateHotel(u, req.params.id, req.body) })));

// ── Favoris ─────────────────────────────────────────────────
app.get("/api/favorites", auth((u) => ({ items: all("SELECT o.* FROM favorites f JOIN offers o ON o.id = f.offer_id WHERE f.user_id = ? AND o.status = 'active'", u.id).map((o) => O.toOffer(o)) })));
app.put("/api/favorites/:offer", auth((u, req) => { if (!O.offerRow(req.params.offer)) fail(404, "Offre introuvable"); run("INSERT OR IGNORE INTO favorites VALUES (?, ?)", u.id, req.params.offer); }));
app.delete("/api/favorites/:offer", auth((u, req) => { run("DELETE FROM favorites WHERE user_id = ? AND offer_id = ?", u.id, req.params.offer); }));

// ── Réservations et avis ────────────────────────────────────
app.get("/api/bookings", auth((u) => ({ bookings: B.myBookings(u) })));
app.post("/api/bookings", auth((u, req) => ({ booking: B.createBooking(u, req.body) })));
app.post("/api/bookings/:id", auth((u, req) => ({ booking: B.act(u, id(req), req.body) })));
app.get("/api/reviews", auth((u) => ({ reviews: O.reviewsWhere("r.user_id = ?", u.id) })));
app.post("/api/reviews", auth((u, req) => B.addReview(u, req.body)));
app.post("/api/reviews/:id/reply", auth((u, req) => B.replyReview(u, id(req), req.body)));

// ── Porte-monnaie ───────────────────────────────────────────
const wallet = (u) => ({ balance: U.balance(u.id), transactions: all("SELECT id, amount, type, booking_id AS bookingId, created_at AS createdAt FROM wallet_tx WHERE user_id = ? ORDER BY id DESC LIMIT 100", u.id) });
app.get("/api/wallet", auth(wallet));
app.post("/api/wallet/:move", auth((u, req) => tx(() => {
  const n = int(req.body.amount, 1, 10_000_000, "Montant invalide");
  if (req.params.move === "recharge") U.walletTx(u.id, n, "RECHARGE");
  else if (req.params.move === "withdraw") { if (U.balance(u.id) < n) fail(409, "Solde insuffisant dans votre porte-monnaie"); U.walletTx(u.id, -n, "RETRAIT"); }
  else fail(404, "Route inconnue");
  return wallet(u);
})));

// ── Messages et notifications ───────────────────────────────
const contact = (r) => ({ id: r.id, name: `${r.first_name} ${r.last_name}`, role: r.role === "CLIENT" && r.is_host ? "HOTE" : r.role });
/** On peut écrire aux gérants, aux admins, et à toute personne avec qui on a un lien. */
function canWrite(u, other) {
  if (!other || other.id === u.id || other.deleted) return false;
  if (other.is_host || other.role !== "CLIENT" || U.isAdmin(u)) return true;
  if (get("SELECT 1 FROM messages WHERE from_id = ? AND to_id = ?", other.id, u.id)) return true;
  return !!get("SELECT 1 FROM bookings b LEFT JOIN offers o ON o.id = b.offer_id LEFT JOIN hotels h ON h.id = b.hotel_id WHERE b.user_id = ? AND (o.owner_id = ? OR h.owner_id = ? OR b.hotel_id = ?)", other.id, u.id, u.id, u.hotelId ?? "");
}
app.get("/api/messages", auth((u) => {
  const ids = new Set(all("SELECT from_id AS a, to_id AS b FROM messages WHERE from_id = ? OR to_id = ?", u.id, u.id).map((m) => (m.a === u.id ? m.b : m.a)));
  const add = (rows) => rows.forEach((r) => r.id !== u.id && ids.add(r.id));
  if (u.role === "PDG") add(all("SELECT id FROM users WHERE role='DIRECTEUR' AND created_by = ? AND deleted = 0", u.id));
  if (u.role === "DIRECTEUR") add(all("SELECT owner_id AS id FROM hotels WHERE id = ?", u.hotelId));
  for (const b of B.myBookings(u)) if (b.contactId && b.contactId !== u.id) ids.add(b.contactId);
  const contacts = [...ids].map((i) => get("SELECT * FROM users WHERE id = ?", i)).filter(Boolean).map((r) => ({
    ...contact(r), unread: get("SELECT COUNT(*) AS n FROM messages WHERE from_id = ? AND to_id = ? AND read = 0", r.id, u.id).n,
    last: get("SELECT content, created_at AS at FROM messages WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?) ORDER BY id DESC", u.id, r.id, r.id, u.id) ?? null,
  }));
  return { contacts: contacts.sort((a, b) => ((b.last?.at ?? "") > (a.last?.at ?? "") ? 1 : -1)) };
}));
app.get("/api/messages/:id", auth((u, req) => {
  const other = get("SELECT * FROM users WHERE id = ?", id(req));
  if (!canWrite(u, other)) fail(404, "Contact introuvable");
  run("UPDATE messages SET read = 1 WHERE from_id = ? AND to_id = ?", other.id, u.id);
  return { contact: contact(other), messages: all("SELECT id, from_id AS fromId, content, created_at AS createdAt FROM messages WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?) ORDER BY id LIMIT 500", u.id, other.id, other.id, u.id) };
}));
app.post("/api/messages/:id", auth((u, req) => {
  const other = get("SELECT * FROM users WHERE id = ?", id(req));
  if (!canWrite(u, other)) fail(404, "Contact introuvable");
  insert("messages", { from_id: u.id, to_id: other.id, content: text(req.body.content, 2000) ?? fail(400, "Message obligatoire") });
}));
app.get("/api/notifications", auth((u) => ({
  items: all("SELECT id, text, params, link, read, created_at AS createdAt FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30", u.id).map((n) => ({ ...n, params: JSON.parse(n.params), read: !!n.read })),
  unread: get("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0", u.id).n,
  unreadMessages: get("SELECT COUNT(*) AS n FROM messages WHERE to_id = ? AND read = 0", u.id).n,
})));
app.post("/api/notifications/read", auth((u) => { run("UPDATE notifications SET read = 1 WHERE user_id = ?", u.id); }));

// ── Devenir hôte (vérification d'identité) ──────────────────
app.get("/api/kyc", auth((u) => ({ request: get("SELECT status, reason, created_at AS createdAt FROM kyc WHERE user_id = ? ORDER BY id DESC", u.id) ?? null })));
app.post("/api/kyc", auth((u, req) => tx(() => {
  if (u.role !== "CLIENT") fail(403, "Seuls les comptes voyageurs peuvent devenir hôtes");
  if (u.isHost || u.kycStatus === "PENDING") fail(409, "Une demande est déjà en cours ou acceptée");
  const b = req.body, files = list(b.files, 3);
  need(b.accept === true, "Acceptez les conditions d'utilisation");
  need(files.length, "Joignez au moins une photo de votre pièce d'identité");
  need(files.every((f) => f.startsWith("/api/files/")), "Fichier inconnu");
  checkFiles(files, u);
  const phone = phoneOf(b.phone, u.id) ?? fail(400, "Numéro de téléphone invalide");
  insert("kyc", { user_id: u.id, full_name: text(b.fullName, 120) ?? fail(400, "Nom complet obligatoire"), doc_type: text(b.docType, 60) ?? "CNI", doc_number: text(b.docNumber, 60) ?? fail(400, "Numéro du document obligatoire"), files: JSON.stringify(files), phone, pay_provider: text(b.payProvider, 60) ?? null, pay_account: text(b.payAccount, 60) ?? null });
  update("users", u.id, { kyc_status: "PENDING", phone });
  for (const a of all("SELECT id FROM users WHERE role IN ('ADMIN','SUPERADMIN') AND deleted = 0")) U.notify(a.id, "{name} demande à devenir hôte", { name: U.fullName(u) }, "/admin?tab=kyc");
  return { user: U.findUserById(u.id) };
})));

// ── Espace gestion (hôte, directeur, PDG) ───────────────────
app.get("/api/manage", auth((u) => {
  const hotels = U.managedHotels(u);
  if (!hotels.length && !u.isHost) fail(403, "Accès réservé");
  const q = hotels.map(() => "?").join(",");
  return {
    offers: O.managedOffers(u), bookings: B.managedBookings(u),
    reviews: hotels.length ? O.reviewsWhere(`r.hotel_id IN (${q})`, ...hotels) : O.reviewsWhere("o.owner_id = ?", u.id),
    earnings: u.isHost ? B.earnings(u) : null,
    hotels: hotels.map((h) => ({ ...O.toHotel(O.hotelRow(h)), stats: B.hotelStats(h) })),
    staff: hotels.length ? all(`SELECT id, hotel_id AS hotelId, name, role, contact, active FROM staff WHERE hotel_id IN (${q}) ORDER BY name`, ...hotels) : [],
    directors: u.role === "PDG" ? all("SELECT id, first_name AS firstName, last_name AS lastName, email, phone, gender, hotel_id AS hotelId FROM users WHERE role='DIRECTEUR' AND created_by = ? AND deleted = 0", u.id) : [],
  };
}));
const staffRow = (u, b) => {
  const hotel_id = text(b.hotelId) ?? u.hotelId;
  if (!U.managedHotels(u).includes(hotel_id)) fail(403, "Accès réservé");
  return { hotel_id, name: text(b.name, 100) ?? fail(400, "Nom obligatoire"), role: text(b.role, 60) ?? "", contact: text(b.contact, 60) ?? "", active: b.active === false || b.active === 0 ? 0 : 1 };
};
const ownStaff = (u, i) => { const s = get("SELECT * FROM staff WHERE id = ?", i); if (!s || !U.managedHotels(u).includes(s.hotel_id)) fail(404, "Introuvable"); return s; };
app.post("/api/staff", auth((u, req) => { insert("staff", staffRow(u, req.body)); }));
app.patch("/api/staff/:id", auth((u, req) => { const s = ownStaff(u, id(req)); update("staff", s.id, staffRow(u, { hotelId: s.hotel_id, ...req.body })); }));
app.delete("/api/staff/:id", auth((u, req) => { run("DELETE FROM staff WHERE id = ?", ownStaff(u, id(req)).id); }));
const directorRow = (u, b, except) => {
  if (!U.managedHotels(u).includes(b.hotelId)) fail(400, "Choisissez un de vos hôtels");
  return { first_name: text(b.firstName, 60) ?? fail(400, "Prénom et nom obligatoires"), last_name: text(b.lastName, 60) ?? fail(400, "Prénom et nom obligatoires"), email: emailFree(email(b.email), except), phone: phoneOf(b.phone, except), gender: text(b.gender, 20) ?? null, hotel_id: b.hotelId };
};
const ownDirector = (u, i) => get("SELECT id FROM users WHERE id = ? AND role='DIRECTEUR' AND created_by = ? AND deleted = 0", i, u.id) ?? fail(404, "Introuvable");
app.post("/api/directors", pdg((u, req) => { insert("users", { ...directorRow(u, req.body, 0), password_hash: hashPassword(password(req.body.password)), role: "DIRECTEUR", created_by: u.id }); }));
app.patch("/api/directors/:id", pdg((u, req) => {
  const d = ownDirector(u, id(req));
  update("users", d.id, { ...directorRow(u, req.body, d.id), ...(text(req.body.password) && { password_hash: hashPassword(password(req.body.password)) }) });
}));
app.delete("/api/directors/:id", pdg((u, req) => { const d = ownDirector(u, id(req)); update("users", d.id, { deleted: 1, email: `supprime-${d.id}@invalid`, phone: null }); }));

// ── Administration ──────────────────────────────────────────
app.get("/api/admin", admin((u) => {
  const sum = (c) => get(`SELECT COALESCE(SUM(${c}),0) AS s FROM payments`).s;
  const keys = ["commission_pct", "refund_full_days", "refund_partial_days", "refund_partial_pct", "rates"];
  return {
    users: all("SELECT * FROM users WHERE deleted = 0 ORDER BY id").map(U.publicUser),
    offers: all("SELECT * FROM offers WHERE status <> 'deleted' AND parent_id IS NULL ORDER BY platform, title").map((o) => O.toOffer(o)),
    kyc: all("SELECT k.*, u.first_name, u.last_name, u.email FROM kyc k JOIN users u ON u.id = k.user_id WHERE u.deleted = 0 ORDER BY k.status = 'PENDING' DESC, k.id DESC").map((k) => ({ id: k.id, userId: k.user_id, name: `${k.first_name} ${k.last_name}`, email: k.email, fullName: k.full_name, docType: k.doc_type, docNumber: k.doc_number, files: JSON.parse(k.files), phone: k.phone, payProvider: k.pay_provider, payAccount: k.pay_account, status: k.status, reason: k.reason, createdAt: k.created_at })),
    reviews: O.reviewsWhere("1 = 1"), bookings: B.allBookings(),
    contact: all("SELECT id, name, email, subject, message, created_at AS createdAt FROM contact_messages ORDER BY id DESC LIMIT 200"),
    log: all("SELECT l.id, l.action, l.target, l.details, l.created_at AS createdAt, u.first_name || ' ' || u.last_name AS admin FROM admin_log l JOIN users u ON u.id = l.admin_id ORDER BY l.id DESC LIMIT 300"),
    ...(u.role === "SUPERADMIN" && {
      settings: Object.fromEntries(keys.map((k) => [k, U.setting(k)])),
      finance: { gross: sum("amount"), commission: sum("commission"), commissionRefunded: sum("commission_refunded"), refunded: sum("refunded"), netHosts: sum("net"), payments: get("SELECT COUNT(*) AS n FROM payments").n },
    }),
  };
}));
const target = (u, req) => {
  const t = get("SELECT * FROM users WHERE id = ? AND deleted = 0", id(req)) ?? fail(404, "Utilisateur introuvable");
  if (t.id === u.id || t.role === "SUPERADMIN" || (t.role === "ADMIN" && u.role !== "SUPERADMIN")) fail(403, "Accès réservé");
  return t;
};
app.post("/api/admin/users/:id/suspend", admin((u, req) => { const t = target(u, req), on = req.body.suspended === true; update("users", t.id, { suspended: on ? 1 : 0 }); U.adminLog(u, on ? "Compte suspendu" : "Compte réactivé", t.email, text(req.body.reason, 300) ?? ""); }));
app.delete("/api/admin/users/:id", admin((u, req) => tx(() => {
  const t = target(u, req);
  if (t.role === "PDG") fail(409, "Ce compte possède des hôtels");
  const n = B.adminCancel("user_id = ? OR offer_id IN (SELECT id FROM offers WHERE owner_id = ?)", "Compte supprimé", t.id, t.id);
  run("UPDATE offers SET status = 'deleted' WHERE owner_id = ?", t.id);
  update("users", t.id, { deleted: 1, email: `supprime-${t.id}@invalid`, phone: null });
  U.adminLog(u, "Compte supprimé", t.email, `${n} réservation(s) annulée(s)`);
  return { cancelled: n };
})));
app.post("/api/admin/kyc/:id", admin((u, req) => tx(() => {
  const k = get("SELECT * FROM kyc WHERE id = ?", id(req)) ?? fail(404, "Demande introuvable");
  if (k.status !== "PENDING") fail(409, "Demande déjà traitée");
  const ok = req.body.approve === true;
  const reason = ok ? null : text(req.body.reason, 300) ?? "Documents invalides ou illisibles.";
  update("kyc", k.id, { status: ok ? "APPROVED" : "REJECTED", reason });
  update("users", k.user_id, ok ? { kyc_status: "APPROVED", is_host: 1 } : { kyc_status: "REJECTED" });
  U.notify(k.user_id, ok ? "Votre identité est vérifiée : vous êtes maintenant hôte !" : "Votre demande pour devenir hôte a été refusée.", {}, "/devenir-hote");
  U.adminLog(u, ok ? "Hôte approuvé" : "Hôte refusé", k.full_name, reason ?? "");
})));
app.post("/api/admin/offers/:id/status", admin((u, req) => {
  const o = O.offerRow(req.params.id) ?? fail(404, "Offre introuvable"), off = req.body.disabled === true;
  run("UPDATE offers SET status = ? WHERE id = ? OR parent_id = ?", off ? "disabled" : "active", o.id, o.id);
  U.adminLog(u, off ? "Annonce désactivée" : "Annonce réactivée", o.title);
}));
app.delete("/api/admin/offers/:id", admin((u, req) => tx(() => {
  const o = O.offerRow(req.params.id) ?? fail(404, "Offre introuvable");
  const n = B.adminCancel("id IN (SELECT booking_id FROM booking_units WHERE offer_id = ? OR offer_id IN (SELECT id FROM offers WHERE parent_id = ?))", "Annonce supprimée", o.id, o.id);
  run("UPDATE offers SET status = 'deleted' WHERE id = ? OR parent_id = ?", o.id, o.id);
  U.adminLog(u, "Annonce supprimée", o.title, `${n} réservation(s) annulée(s)`);
  return { cancelled: n };
})));
app.delete("/api/admin/reviews/:id", admin((u, req) => { B.deleteReview(id(req)); U.adminLog(u, "Avis supprimé", id(req)); }));
app.post("/api/admin/admins", superAdmin((u, req) => {
  const b = req.body;
  insert("users", { first_name: text(b.firstName, 60) ?? fail(400, "Prénom et nom obligatoires"), last_name: text(b.lastName, 60) ?? fail(400, "Prénom et nom obligatoires"), email: emailFree(email(b.email)), password_hash: hashPassword(password(b.password)), role: "ADMIN", created_by: u.id });
  U.adminLog(u, "Administrateur créé", b.email);
}));
app.put("/api/admin/settings", superAdmin((u, req) => tx(() => {
  const b = req.body, set = (k, v) => run("UPDATE settings SET value = ? WHERE key = ?", JSON.stringify(v), k);
  for (const [k, max] of [["commission_pct", 100], ["refund_full_days", 365], ["refund_partial_days", 365], ["refund_partial_pct", 100]]) if (b[k] !== undefined) { const n = num(b[k]); need(n !== undefined && n >= 0 && n <= max, "Réglage invalide"); set(k, n); }
  if (b.rates) {
    const rates = U.setting("rates");
    for (const k of Object.keys(rates)) if (b.rates[k] !== undefined) { rates[k] = num(b.rates[k]); need(rates[k] > 0, "Taux de change invalide"); }
    rates.XAF = 1;
    set("rates", rates);
  }
  U.adminLog(u, "Réglages modifiés", "plateforme");
})));

app.use("/api", () => fail(404, "Route inconnue"));

// ── Frontend compilé ────────────────────────────────────────
const dist = path.join(import.meta.dirname, "../frontend/dist");
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.use((_req, res) => res.sendFile("index.html", { root: dist }));
}
app.use((err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, params: err.params });
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "JSON invalide" });
  if (err.type === "entity.too.large") return res.status(413).json({ error: "Fichier trop lourd ({n} Mo maximum)", params: { n: 15 } });
  console.error(err);
  res.status(500).json({ error: "Erreur interne du serveur" });
});
const port = Number(process.env.PORT ?? 4000);
const server = app.listen(port);
server.on("listening", () => console.log(`API prête : http://localhost:${port}`));
server.on("error", (e) => {
  console.error(e.code === "EADDRINUSE" ? `Le port ${port} est déjà utilisé : l'API tourne peut-être déjà.` : e);
  process.exit(1);
});
