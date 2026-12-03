// Vérifie les règles métier des trois services. Lancer : npm test (dans backend/)
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, test } from "node:test";

const PORT = 4999, dir = mkdtempSync(path.join(tmpdir(), "hh-"));
let api;
before(async () => {
  if (process.env.TEST_LIBSQL) await new Promise((ok, ko) => spawn(process.execPath, [path.join(import.meta.dirname, "../setup-online.js")], { env: { ...process.env, DATABASE_URL: `file:${path.join(dir, "hh-v2.sqlite")}`, ADMIN_EMAIL: "chef@x.cm", ADMIN_PASSWORD: "motdepasselong", DEMO_PASSWORD: "demo1234" }, stdio: "inherit" }).on("exit", (c) => (c ? ko(new Error("setup")) : ok())));
  api = spawn(process.execPath, [path.join(import.meta.dirname, "../server.js")], { env: { ...process.env, ...(process.env.TEST_LIBSQL && { DATABASE_URL: `file:${path.join(dir, "hh-v2.sqlite")}` }), PORT: String(PORT), DATA_DIR: dir, NODE_ENV: "test" }, stdio: "inherit" });
  for (let i = 0; i < 60; i++) { if (await fetch(`http://localhost:${PORT}/api/settings`).then((r) => r.ok, () => false)) return; await new Promise((r) => setTimeout(r, 100)); }
  throw new Error("API non démarrée");
});
after(() => api.kill());
const sql = (q, ...p) => { const d = new DatabaseSync(path.join(dir, "hh-v2.sqlite")); d.exec("PRAGMA busy_timeout = 3000"); d.prepare(q).run(...p); d.close(); };
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

async function session(email) {
  let cookie = "";
  const call = async (method, url, body, expect = 200) => {
    const raw = Buffer.isBuffer(body?.raw);
    const r = await fetch(`http://localhost:${PORT}/api${url}`, { method, headers: { cookie, ...(body && { "Content-Type": raw ? body.type : "application/json" }) }, body: body && (raw ? body.raw : JSON.stringify(body)) });
    const c = r.headers.get("set-cookie"); if (c) cookie = c.split(";")[0];
    const j = r.headers.get("content-type")?.includes("json") ? await r.json() : null;
    assert.equal(r.status, expect === 200 && r.status === 201 ? 201 : expect, `${method} ${url} → ${r.status} ${JSON.stringify(j)}`);
    return j;
  };
  const s = { get: (u, e) => call("GET", u, undefined, e), post: (u, b, e) => call("POST", u, b ?? {}, e), patch: (u, b, e) => call("PATCH", u, b, e), put: (u, b, e) => call("PUT", u, b ?? {}, e), del: (u, e) => call("DELETE", u, undefined, e) };
  if (email) await s.post("/auth/login", { email, password: "demo1234" });
  return s;
}
const PNG = { type: "image/png", raw: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), Buffer.alloc(40)]) };
let n = 0;
async function newUser() { const s = await session(); const k = ++n; const { user } = await s.post("/auth/register", { firstName: "T", lastName: "Est", email: `t${k}@x.cm`, phone: `69000100${k}`, password: "motdepasse" }, 201); return Object.assign(s, { user }); }

test("les prix ne sortent que pour HotelHub", async () => {
  const s = await session();
  for (const [p, shown] of [["hotelhub", true], ["house-renting", false], ["room-renting", false]]) {
    const r = await s.get(`/offers?platform=${p}&limit=100&maxPrice=1`);
    if (!shown) { assert.ok(r.items.length); assert.equal(r.facets.maxPrice, null); for (const o of r.items) { assert.equal(o.price, null); assert.equal((await s.get(`/offers/${o.id}`)).offer.price, null); } }
    else assert.equal(r.items.length, 0);
  }
});
test("recherche : fautes, équipements, dates, pages", async () => {
  const s = await session();
  assert.ok((await s.get("/offers?platform=room-renting&q=Krbi")).found > 0);
  assert.equal((await s.get("/offers?platform=room-renting&limit=5&page=2")).items.length, 5);
  assert.ok((await s.get("/offers?platform=hotelhub&amenities=Wifi")).items.every((o) => o.amenities.includes("Wifi")));
  await s.get("/offers?platform=__proto__", 400);
  assert.ok(!(await s.get("/offers?platform=hotelhub&limit=100")).items.some((o) => o.hotelId === "h6"), "hôtel inactif masqué");
});
test("HotelHub : réserver, payer, accepter, terminer, noter, répondre", async () => {
  const c = await newUser(), d = await session("directeur@housing.cm");
  const b = { offerId: "hh-r1", startDate: day(40), endDate: day(43), guests: 2 };
  await c.post("/bookings", b, 400);
  await c.post("/bookings", { ...b, arrivalTime: "03:00" }, 400);
  await c.post("/bookings", { ...b, arrivalTime: "14:00", guests: 9 }, 400);
  const { booking } = await c.post("/bookings", { ...b, arrivalTime: "14:00" });
  assert.deepEqual([booking.status, booking.total], ["UNPAID", 195000]);
  await (await newUser()).post("/bookings", { ...b, arrivalTime: "14:00" }, 409);
  await d.post(`/bookings/${booking.id}`, { action: "accept" }, 409);
  await c.post(`/bookings/${booking.id}`, { action: "pay", method: "WALLET" }, 400);
  assert.equal((await c.post(`/bookings/${booking.id}`, { action: "pay", method: "CARD" })).booking.status, "PAID");
  await (await session("hote@housing.cm")).post(`/bookings/${booking.id}`, { action: "accept" }, 404);
  await c.post(`/bookings/${booking.id}`, { action: "accept" }, 403);
  await d.post(`/bookings/${booking.id}`, { action: "accept" });
  await d.post(`/bookings/${booking.id}`, { action: "complete" }, 400);
  await c.post("/reviews", { bookingId: booking.id, rating: 4, comment: "Bien" }, 409);
  sql("UPDATE bookings SET start_date = ?, end_date = ? WHERE id = ?", day(-3), day(-1), booking.id);
  await d.post(`/bookings/${booking.id}`, { action: "complete" });
  await c.post("/reviews", { bookingId: booking.id, rating: 4, comment: "Bien" });
  await c.post("/reviews", { bookingId: booking.id, rating: 4, comment: "Bis" }, 409);
  const m = await d.get("/manage");
  await d.post(`/reviews/${m.reviews[0].id}/reply`, { reply: "Merci" });
  assert.equal((await c.get("/reviews")).reviews[0].reply, "Merci");
  assert.ok((await c.get("/notifications")).unread >= 3);
});
test("HotelHub : la privatisation bloque toutes les chambres", async () => {
  const c = await newUser(), b = { mode: "privatization", hotelId: "h1", startDate: day(60), endDate: day(62), guests: 4, arrivalTime: "10:00" };
  assert.equal((await c.post("/bookings", b)).booking.total, 3000000);
  await c.post("/bookings", { offerId: "hh-r1", startDate: day(61), endDate: day(63), guests: 1, arrivalTime: "10:00" }, 409);
  assert.equal((await c.get(`/hotels/h1?from=${day(60)}&to=${day(62)}`)).canPrivatize, false);
  await c.post("/bookings", { ...b, hotelId: "h2" }, 400);
});
test("KamerStay : acompte, commission, porte-monnaie, remboursement", async () => {
  const c = await newUser(), h = await session("hote.maison@housing.cm");
  const { booking } = await c.post("/bookings", { offerId: "hr-7", startDate: day(30), endDate: day(34), guests: 2 });
  assert.equal(booking.total, 60000);
  const mod = await c.post(`/bookings/${booking.id}`, { action: "modify", endDate: day(32), guests: 1 });
  assert.deepEqual([mod.booking.total, mod.booking.guests], [30000, 1]);
  await c.post(`/bookings/${booking.id}`, { action: "pay", method: "WALLET", partial: true }, 409);
  await c.post("/wallet/recharge", { amount: -5 }, 400);
  await c.post("/wallet/recharge", { amount: 20000 });
  const p = await c.post(`/bookings/${booking.id}`, { action: "pay", method: "WALLET", partial: true });
  assert.deepEqual([p.booking.status, p.booking.paid], ["CONFIRMED", 15000]);
  assert.equal((await c.get("/wallet")).balance, 5000);
  assert.equal((await h.get("/wallet")).balance, 13500);
  assert.deepEqual([(await h.get("/manage")).earnings.net, (await h.get("/manage")).earnings.commission], [13500, 1500]);
  await c.post(`/bookings/${booking.id}`, { action: "pay", method: "CARD" }, 409);
  assert.equal((await c.post(`/bookings/${booking.id}`, { action: "cancel" })).booking.refund, 15000);
  assert.equal((await c.get("/wallet")).balance, 20000);
  assert.equal((await h.get("/wallet")).balance, 0);
  await c.post("/wallet/withdraw", { amount: 99999 }, 409);
  // remboursement partiel (entre 2 et 7 jours)
  const b2 = (await c.post("/bookings", { offerId: "hr-7", startDate: day(4), endDate: day(5), guests: 1 })).booking;
  await c.post(`/bookings/${b2.id}`, { action: "pay", method: "MTN" });
  assert.equal((await c.post(`/bookings/${b2.id}`, { action: "cancel" })).booking.refund, 7500);
  assert.equal((await h.get("/wallet")).balance, 6750);
  // espèces : rien n'est crédité ni remboursé
  const b3 = (await c.post("/bookings", { offerId: "hr-7", startDate: day(50), endDate: day(51), guests: 1 })).booking;
  await c.post(`/bookings/${b3.id}`, { action: "pay", method: "CASH" });
  assert.equal((await h.post(`/bookings/${b3.id}`, { action: "cancel" })).booking.refund, 0);
  await h.post("/bookings", { offerId: "hr-7", startDate: day(70), endDate: day(71), guests: 1 }, 403);
});
test("KamerStay : avis possible dès la moitié du séjour", async () => {
  const c = await newUser();
  const { booking } = await c.post("/bookings", { offerId: "hr-2", startDate: day(5), endDate: day(9), guests: 1 });
  await c.post(`/bookings/${booking.id}`, { action: "pay", method: "CARD" });
  await c.post("/reviews", { bookingId: booking.id, rating: 5, comment: "x" }, 409);
  sql("UPDATE bookings SET start_date = ?, end_date = ? WHERE id = ?", day(-2), day(2), booking.id);
  await c.post("/reviews", { bookingId: booking.id, rating: 5, comment: "Super" });
});
test("Loomdaah : gratuit, 24 h, maison entière ou chambres", async () => {
  const c = await newUser(), h = await session("hote@housing.cm");
  const b = { offerId: "rr-h1", mode: "whole", startDate: day(20), endDate: day(22), guests: 2 };
  const { booking } = await c.post("/bookings", b);
  assert.deepEqual([booking.status, booking.total, booking.units.length], ["PENDING", null, 2]);
  await c.post("/bookings", { offerId: "rr-r1", startDate: day(21), endDate: day(23), guests: 1 }, 409);
  await c.post(`/bookings/${booking.id}`, { action: "pay", method: "CARD" }, 400).catch(() => c.post(`/bookings/${booking.id}`, { action: "pay", method: "CARD" }, 409));
  await h.post(`/bookings/${booking.id}`, { action: "refuse", reason: "Complet" });
  const b2 = (await c.post("/bookings", { ...b, mode: "rooms", roomIds: ["rr-r2"], guests: 1 })).booking;
  await c.post("/bookings", { ...b, mode: "whole" }, 409);
  await c.post("/bookings", { offerId: "rr-r1", startDate: day(20), endDate: day(22), guests: 1 });
  sql("UPDATE bookings SET expires_at = ? WHERE id = ?", new Date(Date.now() - 1000).toISOString(), b2.id);
  await h.post(`/bookings/${b2.id}`, { action: "accept" }, 409);
  assert.equal((await c.get("/bookings")).bookings.find((x) => x.id === b2.id).status, "EXPIRED");
  const b3 = (await c.post("/bookings", { ...b, mode: "rooms", roomIds: ["rr-r2"], guests: 1 })).booking;
  await h.post(`/bookings/${b3.id}`, { action: "accept" });
  sql("UPDATE bookings SET start_date = ?, end_date = ? WHERE id = ?", day(-3), day(-1), b3.id);
  assert.equal((await c.get("/bookings")).bookings.find((x) => x.id === b3.id).status, "COMPLETED");
  await c.post("/reviews", { bookingId: b3.id, rating: 5, comment: "Merci" });
  await c.patch("/auth/me", { interests: ["cuisine local", "voyages"] });
  assert.ok((await c.get("/offers?platform=room-renting&limit=100")).items.some((o) => o.affinity > 0));
});
test("devenir hôte, publier, pièces privées", async () => {
  const c = await newUser(), a = await session("admin@housing.cm"), x = await newUser();
  await c.post("/files", { type: "text/html", raw: Buffer.from("<script>alert(1)</script>") }, 400);
  await c.post("/files", { type: "image/png", raw: Buffer.from("pas une image du tout") }, 400);
  const cni = (await c.post("/files?private=1", PNG, 201)).url, photo = (await c.post("/files", PNG, 201)).url;
  await x.get(cni.slice(4), 404); await a.get(cni.slice(4)); await x.get(photo.slice(4));
  const offer = { platform: "room-renting", kind: "house", title: "Ma maison", category: "Maison d'Hôtes", city: "Edéa", capacity: 2, surface: 60, images: Array(5).fill(photo), rooms: [{ title: "A", surface: 20 }, { title: "B", surface: 20 }] };
  await c.post("/offers", offer, 403);
  const req = { fullName: "T Est", docNumber: "123", docType: "CNI", phone: "690555555", files: [cni], accept: true };
  await x.post("/kyc", req, 400);
  await c.post("/kyc", req); await c.post("/kyc", req, 409);
  const k = (await a.get("/admin")).kyc.find((r) => r.userId === c.user.id);
  await x.post(`/admin/kyc/${k.id}`, { approve: true }, 403);
  await a.post(`/admin/kyc/${k.id}`, { approve: true });
  await c.post("/offers", { ...offer, images: [photo] }, 400);
  await c.post("/offers", { ...offer, rooms: [] }, 400);
  await c.post("/offers", { ...offer, surface: 30 }, 400);
  const o = (await c.post("/offers", offer)).offer;
  assert.equal((await x.get(`/offers/${o.id}`)).rooms.length, 2);
  await x.patch(`/offers/${o.id}`, { title: "vol" }, 403);
  await c.patch(`/offers/${o.id}`, { title: "Titre 2", status: "inactive" });
  await x.get(`/offers/${o.id}`, 404);
  await a.post(`/admin/offers/${o.id}/status`, { disabled: true });
  await c.patch(`/offers/${o.id}`, { status: "active" }, 403);
  await a.post(`/admin/offers/${o.id}/status`, { disabled: false });
  const { booking } = await x.post("/bookings", { offerId: o.id, startDate: day(9), endDate: day(10), guests: 1 });
  await c.del(`/offers/${o.id}`, 409);
  await x.post(`/bookings/${booking.id}`, { action: "cancel" });
  await c.del(`/offers/${o.id}`);
  const hr = (await c.post("/offers", { platform: "house-renting", title: "Villa", category: "Villa", city: "Kribi", price: 10000, capacity: 2, images: [photo], validFrom: day(10), validTo: day(20) })).offer;
  await x.post("/bookings", { offerId: hr.id, startDate: day(18), endDate: day(22), guests: 1 }, 400);
});
test("directeur, PDG, personnel", async () => {
  const d = await session("directeur@housing.cm"), p = await session("pdg@housing.cm"), c = await newUser();
  await c.get("/manage", 403); await d.patch("/hotels/h2", { name: "x" }, 403);
  const room = { platform: "hotelhub", number: "909", title: "Suite 909", category: "Suite", price: 50000, capacity: 2, images: ["https://images.unsplash.com/x"] };
  const o = (await d.post("/offers", room)).offer; await d.post("/offers", room, 400); await d.del(`/offers/${o.id}`);
  await d.patch("/hotels/h1", { receptionOpen: "09:00", description: "Nouvelle" });
  await d.post("/staff", { name: "Zoé", role: "Accueil", contact: "x" }); await c.post("/staff", { name: "x", hotelId: "h1" }, 403);
  await d.post("/directors", {}, 403);
  await p.post("/directors", { firstName: "N", lastName: "D", email: "nd@x.cm", password: "motdepasse", hotelId: "h2" });
  const dir = (await p.get("/manage")).directors.find((x) => x.email === "nd@x.cm");
  const s = await session(); await s.post("/auth/login", { email: "nd@x.cm", password: "motdepasse" });
  assert.equal((await s.get("/manage")).hotels[0].id, "h2");
  await p.patch(`/directors/${dir.id}`, { ...dir, hotelId: "h3" }); await p.del(`/directors/${dir.id}`);
  await s.get("/manage", 401);
  await p.patch("/hotels/h2", { active: false }); assert.ok(!(await c.get("/hotels")).hotels.some((h) => h.id === "h2")); await p.patch("/hotels/h2", { active: true });
  await p.post("/bookings", { offerId: "hh-r3", startDate: day(5), endDate: day(6), guests: 1, arrivalTime: "12:00" }, 403);
});
test("messages, favoris, profil", async () => {
  const c = await newUser(), d = await session("directeur@housing.cm"), o = await newUser();
  const dir = (await c.get("/hotels/h1")).manager;
  await c.post(`/messages/${dir.id}`, { content: "Bonjour" });
  const me = (await d.get("/messages")).contacts.find((x) => x.unread); assert.equal(me.last.content, "Bonjour");
  await d.post(`/messages/${me.id}`, { content: "Bienvenue" }); assert.equal((await c.get(`/messages/${dir.id}`)).messages.length, 2);
  await c.post(`/messages/${o.user.id}`, { content: "spam" }, 404);
  await c.put("/favorites/rr-l1"); assert.equal((await c.get("/favorites")).items[0].price, null); await c.del("/favorites/rr-l1");
  await c.patch("/auth/me", { email: "demo@housing.cm" }, 409); await c.patch("/auth/me", { role: "SUPERADMIN" });
  assert.equal((await c.get("/auth/me")).user.role, "CLIENT");
  await c.put("/auth/password", { current: "faux", next: "nouveau123" }, 400); await c.put("/auth/password", { current: "motdepasse", next: "nouveau123" });
  const s = await session(); await s.post("/auth/login", { email: c.user.phone, password: "nouveau123" });
});
test("administration : suspendre, supprimer, modérer, réglages", async () => {
  const a = await session("admin@housing.cm"), sa = await session("superadmin@housing.cm"), c = await newUser();
  await c.get("/admin", 403); assert.equal((await a.get("/admin")).finance, undefined); assert.ok((await sa.get("/admin")).finance);
  await a.put("/admin/settings", { commission_pct: 1 }, 403); await sa.put("/admin/settings", { commission_pct: 200 }, 400);
  await sa.put("/admin/settings", { commission_pct: 12, rates: { EUR: 0.0016 } }); assert.equal((await c.get("/settings")).rates.EUR, 0.0016);
  await a.post(`/admin/users/${c.user.id}/suspend`, { suspended: true }); await c.get("/bookings", 401);
  await a.post(`/admin/users/${c.user.id}/suspend`, { suspended: false }); await c.get("/bookings");
  const { booking } = await c.post("/bookings", { offerId: "rr-l3", startDate: day(15), endDate: day(16), guests: 1 });
  assert.equal((await a.del("/admin/offers/rr-l3")).cancelled, 1);
  assert.equal((await c.get("/bookings")).bookings.find((b) => b.id === booking.id).status, "CANCELLED");
  const r = (await a.get("/admin")).reviews[0]; await a.del(`/admin/reviews/${r.id}`);
  await sa.post("/admin/admins", { firstName: "N", lastName: "A", email: "na@x.cm", password: "motdepasse" }); await a.post("/admin/admins", {}, 403);
  const admins = (await sa.get("/admin")).users; await a.del(`/admin/users/${admins.find((u) => u.role === "SUPERADMIN").id}`, 403);
  await a.del(`/admin/users/${c.user.id}`); await c.get("/bookings", 401);
  assert.ok((await a.get("/admin")).log.length >= 5);
});
test("KYC refusé puis redemandé", async () => {
  const c = await newUser(), a = await session("admin@housing.cm"), f = (await c.post("/files?private=1", PNG, 201)).url;
  const req = { fullName: "A", docNumber: "1", phone: "690777777", files: [f], accept: true };
  await c.post("/kyc", req); const k = (await a.get("/admin")).kyc.find((x) => x.userId === c.user.id);
  await a.post(`/admin/kyc/${k.id}`, { approve: false, reason: "Flou" }); assert.equal((await c.get("/kyc")).request.reason, "Flou"); await c.post("/kyc", req);
});

test("deux réservations au même instant : une seule passe", async () => {
  const people = await Promise.all([newUser(), newUser(), newUser()]);
  const r = await Promise.allSettled(people.map((c) => c.post("/bookings", { offerId: "rr-l8", startDate: day(80), endDate: day(82), guests: 1 })));
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.ok(r.filter((x) => x.status === "rejected").every((x) => /409/.test(x.reason.message)));
});
test("trop d'essais de mot de passe : bloqué", async () => {
  const s = await session();
  for (let i = 0; i < 10; i++) await s.post("/auth/login", { email: "admin@housing.cm", password: "faux" }, 401);
  await s.post("/auth/login", { email: "admin@housing.cm", password: "demo1234" }, 429);
});
