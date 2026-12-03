// Réservations, paiements, remboursements, avis : le cœur des règles métier.
import { all, get, insert, run, tx, update } from "./db.js";
import { fail, int, list, need, text } from "./http.js";
import { BLOCKING, PAY_METHODS, RULES } from "../shared/price-units.js";
import { deposit, isDate, nightsBetween, quote } from "../shared/pricing.js";
import { childRooms, hotelRow, busyIds, isFree, isOpen, offerRow } from "./offers.js";
import { balance, fullName, managedHotels, managersOf, managesOffer, notify, setting, walletTx } from "./users.js";
import { checkFiles } from "./files.js";

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const row = async (id) => (await get("SELECT * FROM bookings WHERE id = ?", id));

/** Passe les réservations dépassées à leur état final. Appelé avant chaque lecture. */
export async function sweep() {
  for (const b of (await all("SELECT * FROM bookings WHERE status = 'PENDING' AND expires_at < ?", new Date().toISOString()))) {
    (await update("bookings", b.id, { status: "EXPIRED" }));
    (await notify(b.user_id, "L'hôte n'a pas répondu à temps : votre demande a expiré.", {}, "/compte"));
  }
  (await run("UPDATE bookings SET status = 'EXPIRED' WHERE status IN ('UNPAID','PENDING') AND start_date < ?", today()));
  (await run("UPDATE bookings SET status = 'COMPLETED' WHERE status = 'CONFIRMED' AND platform <> 'hotelhub' AND end_date <= ?", today()));
}

// ── Création ────────────────────────────────────────────────
function checkDates(start, end) {
  need(isDate(start) && isDate(end), "Choisissez des dates valides");
  need(start >= today(), "La date d'arrivée est déjà passée");
  const n = nightsBetween(start, end);
  need(n > 0, "La date de départ doit être après l'arrivée");
  need(n <= 365, "Un séjour ne peut pas dépasser un an");
}
/** Logements à bloquer, capacité et prix par nuit selon la demande. */
async function target(b) {
  if (b.mode === "privatization") {
    const h = (await hotelRow(text(b.hotelId) ?? ""));
    if (!h?.active) fail(404, "Hôtel introuvable");
    need(h.privatization_price, "Cet hôtel ne peut pas être privatisé");
    const units = (await all("SELECT * FROM offers WHERE hotel_id = ? AND status IN ('active','inactive')", h.id));
    return { platform: "hotelhub", offer: null, hotel: h, units, price: h.privatization_price, capacity: units.reduce((s, u) => s + u.capacity, 0), mode: "privatization" };
  }
  const o = (await offerRow(text(b.offerId) ?? "")) ?? fail(404, "Offre introuvable");
  need((await isOpen(o)), "Ce logement n'est pas disponible");
  const hotel = o.hotel_id ? (await hotelRow(o.hotel_id)) : null;
  if (o.kind !== "house") {
    if (o.parent_id) need((await isOpen((await offerRow(o.parent_id)) ?? { status: "x" })), "Ce logement n'est pas disponible");
    return { platform: o.platform, offer: o, hotel, units: [o], price: o.price, capacity: o.capacity, mode: "single" };
  }
  const rooms = (await childRooms(o.id));
  const wanted = b.mode === "rooms" ? rooms.filter((r) => list(b.roomIds).includes(r.id)) : rooms;
  need(wanted.length > 0, "Choisissez au moins une chambre");
  return { platform: o.platform, offer: o, hotel, units: wanted, price: 0, capacity: wanted.reduce((s, r) => s + r.capacity, 0), mode: b.mode === "rooms" ? "rooms" : "whole" };
}
export async function createBooking(user, b) {
  if (["ADMIN", "SUPERADMIN", "PDG", "DIRECTEUR"].includes(user.role)) fail(403, "Seuls les comptes voyageurs peuvent réserver");
  checkDates(b.startDate, b.endDate);
  const t = (await target(b));
  if (t.offer && (await managesOffer(user, t.offer))) fail(403, "Vous ne pouvez pas réserver votre propre logement");
  const guests = int(b.guests, 1, 1000, "Nombre de voyageurs invalide");
  need(guests <= t.capacity, "Ce logement accueille au maximum {n} personne(s)", { n: t.capacity });
  if (t.offer?.valid_from) need(b.startDate >= t.offer.valid_from && b.endDate <= t.offer.valid_to, "Ce logement n'est pas proposé à ces dates");
  let arrival = null;
  if (t.hotel) {
    arrival = text(b.arrivalTime);
    need(arrival && /^([01]\d|2[0-3]):[0-5]\d$/.test(arrival), "Indiquez votre heure d'arrivée");
    const { reception_open: o, reception_close: c } = t.hotel;
    const open = o <= c ? arrival >= o && arrival <= c : arrival >= o || arrival <= c;
    need(open, "La réception est ouverte de {a} à {b}", { a: o, b: c });
  }
  const attachments = list(b.attachments, 6);
  need(attachments.every((a) => a.startsWith("/api/files/")), "Pièce jointe invalide");
  (await checkFiles(attachments, user));
  const rules = RULES[t.platform];
  const { nights, total } = quote(rules.paid ? t.price : 0, b.startDate, b.endDate);
  return (await tx(async () => {
    (await sweep());
    const taken = (await busyIds(b.startDate, b.endDate));
    if (t.units.some((u) => taken.has(u.id))) fail(409, t.units.length > 1 ? "Une partie du logement est déjà réservée à ces dates" : "Ce logement est déjà réservé sur une partie de ces dates");
    const id = Number((await insert("bookings", {
      user_id: user.id, platform: t.platform, offer_id: t.offer?.id ?? null, hotel_id: t.hotel?.id ?? null, mode: t.mode, start_date: b.startDate, end_date: b.endDate,
      guests, units: nights, total, arrival_time: arrival, note: text(b.note, 1000) ?? null, attachments: JSON.stringify(attachments), status: rules.firstStatus,
      expires_at: rules.answerHours ? new Date(Date.now() + rules.answerHours * 3_600_000).toISOString() : null,
    })));
    for (const u of t.units) (await insert("booking_units", { booking_id: id, offer_id: u.id }));
    for (const m of (await managersOf(t.hotel ? { hotel_id: t.hotel.id } : t.offer))) (await notify(m, "Nouvelle réservation de {name}", { name: fullName(user) }, "/gestion?tab=bookings"));
    return (await bookingFor(id, user));
  }));
}

// ── Lecture ─────────────────────────────────────────────────
const SQL = `SELECT b.*, o.title AS o_title, o.host AS o_host, o.city AS o_city, o.images AS o_images, o.owner_id, h.name AS h_name, h.city AS h_city, h.images AS h_images, h.cancellation_policy,
  u.first_name, u.last_name, u.email AS u_email, u.phone AS u_phone, r.id AS review_id
  FROM bookings b LEFT JOIN offers o ON o.id = b.offer_id LEFT JOIN hotels h ON h.id = b.hotel_id JOIN users u ON u.id = b.user_id LEFT JOIN reviews r ON r.booking_id = b.id`;
/** Complète une liste de réservations en trois lectures, quel que soit leur nombre. */
async function outAll(list, forManager) {
  if (!list.length) return [];
  const ids = JSON.stringify(list.map((b) => b.id));
  const pays = await all("SELECT booking_id, method, amount, refunded FROM payments WHERE booking_id IN (SELECT value FROM json_each(?)) ORDER BY id", ids);
  const units = await all("SELECT x.booking_id, o.id, o.title FROM booking_units x JOIN offers o ON o.id = x.offer_id WHERE x.booking_id IN (SELECT value FROM json_each(?))", ids);
  const staff = await all("SELECT h.id AS hotel, COALESCE((SELECT MIN(u.id) FROM users u WHERE u.role = 'DIRECTEUR' AND u.hotel_id = h.id AND u.deleted = 0), h.owner_id) AS contact FROM hotels h");
  return list.map((b) => out(b, forManager, pays.filter((p) => p.booking_id === b.id), units.filter((u) => u.booking_id === b.id), b.hotel_id ? staff.find((s) => s.hotel === b.hotel_id)?.contact : b.owner_id));
}
function out(b, forManager, pays, units, contact) {
  const paid = pays.filter((p) => p.method !== "CASH").reduce((s, p) => s + p.amount - p.refunded, 0);
  const pay = pays.at(-1);
  return {
    id: b.id, platform: b.platform, offerId: b.offer_id, hotelId: b.hotel_id, mode: b.mode, startDate: b.start_date, endDate: b.end_date, guests: b.guests, nights: b.units,
    total: RULES[b.platform].paid ? b.total : null, paid, payMethod: pay?.method ?? null, refund: b.refund, status: b.status, expiresAt: b.expires_at, reason: b.reason,
    arrivalTime: b.arrival_time, note: b.note, attachments: JSON.parse(b.attachments), createdAt: b.created_at, reviewed: !!b.review_id, canReview: !forManager && !b.review_id && reviewable(b) === true,
    title: b.mode === "privatization" ? "Privatisation de l'hôtel" : b.o_title, host: b.h_name ?? b.o_host, city: b.h_city ?? b.o_city, image: JSON.parse(b.o_images ?? b.h_images)[0],
    policy: b.cancellation_policy ?? null, contactId: contact ?? null,
    units: units.map(({ id, title }) => ({ id, title })),
    ...(forManager && { client: { id: b.user_id, name: `${b.first_name} ${b.last_name}`, email: b.u_email, phone: b.u_phone } }),
  };
}
const bookingFor = async (id) => (await outAll(await all(`${SQL} WHERE b.id = ?`, id)))[0];
export async function myBookings(user) {
  (await sweep());
  return (await outAll((await all(`${SQL} WHERE b.user_id = ? ORDER BY b.id DESC`, user.id))));
}
export async function managedBookings(user) {
  (await sweep());
  const hotels = (await managedHotels(user));
  return (await outAll(hotels.length ? (await all(`${SQL} WHERE b.hotel_id IN (${hotels.map(() => "?").join(",")}) ORDER BY b.id DESC`, ...hotels)) : (await all(`${SQL} WHERE o.owner_id = ? ORDER BY b.id DESC`, user.id)), true));
}
export const allBookings = async () => { (await sweep()); return (await outAll((await all(`${SQL} ORDER BY b.id DESC`)), true)); };

// ── Actions ─────────────────────────────────────────────────
const isClient = (u, b) => b.user_id === u.id;
async function isManager(u, b) {
  if (b.hotel_id) return (await managedHotels(u)).includes(b.hotel_id);
  return (await offerOwner(b)) === u.id;
}
const offerOwner = async (b) => (await get("SELECT owner_id FROM offers WHERE id = ?", b.offer_id))?.owner_id;

/** Rend l'argent au voyageur et reprend la part de l'hôte. */
async function refund(b, pct) {
  let total = 0;
  for (const p of (await all("SELECT * FROM payments WHERE booking_id = ? AND method <> 'CASH'", b.id))) {
    const back = Math.round(((p.amount - p.refunded) * pct) / 100);
    if (!back) continue;
    const commission = Math.round((p.commission * back) / p.amount);
    (await update("payments", p.id, { refunded: p.refunded + back, commission_refunded: p.commission_refunded + commission }));
    if (RULES[b.platform].wallet) {
      (await walletTx(b.user_id, back, "REMBOURSEMENT", b.id));
      (await walletTx((await offerOwner(b)), -(back - commission), "REMBOURSEMENT_CLIENT", b.id));
    }
    total += back;
  }
  if (total) (await update("bookings", b.id, { refund: b.refund + total }));
  return total;
}
async function refundPct(b) {
  if (b.status === "UNPAID") return 0;
  const days = nightsBetween(today(), b.start_date);
  if (days >= (await setting("refund_full_days"))) return 100;
  return days >= (await setting("refund_partial_days")) ? (await setting("refund_partial_pct")) : 0;
}
export async function act(user, id, body) {
  return (await tx(async () => {
    (await sweep());
    const b = (await row(id));
    if (!b || !(isClient(user, b) || (await isManager(user, b)))) fail(404, "Réservation introuvable");
    const client = isClient(user, b), manager = (await isManager(user, b));
    const only = (ok, ...st) => { if (!ok) fail(403, "Accès réservé"); if (!st.includes(b.status)) fail(409, "Action impossible dans l'état actuel de la réservation"); };
    const tellClient = async (t) => (await notify(b.user_id, t, {}, "/compte"));
    const tellManagers = async (t) => { for (const m of (await managersOf({ hotel_id: b.hotel_id, owner_id: (await offerOwner(b)) }))) (await notify(m, t, { name: fullName(user) }, "/gestion?tab=bookings")); };

    switch (body.action) {
      case "pay": {
        only(client, "UNPAID");
        const method = body.method;
        need(PAY_METHODS[b.platform]?.includes(method), "Mode de paiement invalide");
        const kamer = RULES[b.platform].wallet;
        const amount = kamer && body.partial ? deposit(b.total) : b.total;
        if (method === "WALLET") {
          if ((await balance(user.id)) < amount) fail(409, "Solde insuffisant dans votre porte-monnaie");
          (await walletTx(user.id, -amount, "PAIEMENT", id));
        }
        const cash = method === "CASH";
        const commission = kamer && !cash ? Math.round((amount * (await setting("commission_pct"))) / 100) : 0;
        (await insert("payments", { booking_id: id, amount: cash ? 0 : amount, method, commission, net: cash ? 0 : amount - commission }));
        if (kamer && !cash) (await walletTx((await offerOwner(b)), amount - commission, "GAIN_HOTE", id));
        (await update("bookings", id, { status: kamer ? "CONFIRMED" : "PAID" }));
        (await tellManagers("{name} a payé sa réservation"));
        break;
      }
      case "accept":
        if (b.platform === "hotelhub") only(manager, "PAID"); else { if (b.platform !== "room-renting") fail(409, "Action impossible dans l'état actuel de la réservation"); only(manager, "PENDING"); }
        (await update("bookings", id, { status: "CONFIRMED", expires_at: null }));
        (await tellClient("Votre réservation est acceptée !"));
        break;
      case "refuse":
        only(manager, "PENDING", "UNPAID", "PAID");
        (await refund(b, 100));
        (await update("bookings", id, { status: "REFUSED", reason: text(body.reason, 300) ?? null }));
        (await tellClient("Votre demande de réservation a été refusée."));
        break;
      case "complete":
        only(manager && b.platform === "hotelhub", "CONFIRMED");
        need(b.start_date <= today(), "Le séjour n'a pas encore commencé");
        (await update("bookings", id, { status: "COMPLETED" }));
        (await tellClient("Votre séjour est terminé : donnez votre avis !"));
        break;
      case "cancel": {
        only(true, ...BLOCKING);
        // L'hôte qui annule rembourse tout. Pour un hôtel, sa propre politique s'applique.
        if (manager) (await refund(b, 100));
        else if (RULES[b.platform].wallet) (await refund(b, (await refundPct(b))));
        (await update("bookings", id, { status: "CANCELLED" }));
        manager ? (await tellClient("Votre réservation a été annulée par l'établissement ou l'hôte.")) : (await tellManagers("{name} a annulé sa réservation"));
        break;
      }
      case "modify": {
        only(client, "UNPAID", "PENDING");
        const start = body.startDate ?? b.start_date, end = body.endDate ?? b.end_date;
        checkDates(start, end);
        const units = (await all("SELECT o.* FROM booking_units x JOIN offers o ON o.id = x.offer_id WHERE x.booking_id = ?", id));
        const guests = int(body.guests ?? b.guests, 1, 1000, "Nombre de voyageurs invalide");
        const cap = units.reduce((s, u) => s + u.capacity, 0);
        need(guests <= cap, "Ce logement accueille au maximum {n} personne(s)", { n: cap });
        const o = b.offer_id && (await get("SELECT * FROM offers WHERE id = ?", b.offer_id));
        if (o?.valid_from) need(start >= o.valid_from && end <= o.valid_to, "Ce logement n'est pas proposé à ces dates");
        for (const u of units) if (!(await isFree(u.id, start, end, id))) fail(409, "Ce logement est déjà réservé sur une partie de ces dates");
        const perNight = b.units ? b.total / b.units : 0, n = nightsBetween(start, end);
        (await update("bookings", id, { start_date: start, end_date: end, guests, units: n, total: Math.round(perNight * n) }));
        (await tellManagers("{name} a modifié sa réservation"));
        break;
      }
      default:
        fail(400, "Action inconnue");
    }
    return (await bookingFor(id));
  }));
}
/** Annulation par un administrateur (annonce supprimée, compte supprimé) : remboursement total. */
export async function adminCancel(where, reason, ...p) {
  let n = 0;
  for (const b of (await all(`SELECT * FROM bookings WHERE status IN (${BLOCKING.map(() => "?").join(",")}) AND (${where})`, ...BLOCKING, ...p))) {
    (await refund(b, 100));
    (await update("bookings", b.id, { status: "CANCELLED", reason }));
    (await notify(b.user_id, "Votre réservation a été annulée par l'administration et remboursée.", {}, "/compte"));
    n++;
  }
  return n;
}

// ── Avis ────────────────────────────────────────────────────
/** KamerStay : dès la moitié du séjour. Loomdaah : après le départ. HotelHub : séjour terminé. */
function reviewable(b) {
  if (b.platform === "house-renting") {
    if (!["CONFIRMED", "COMPLETED"].includes(b.status)) return "Seul un séjour confirmé peut être noté";
    const half = Math.floor(nightsBetween(b.start_date, b.end_date) / 2);
    return nightsBetween(b.start_date, today()) >= half || "Vous pourrez noter à partir de la moitié du séjour";
  }
  return b.status === "COMPLETED" || "Vous pourrez noter une fois le séjour terminé";
}
/** Ajoute (+1) ou retire (-1) une note de la moyenne. */
async function applyRating(table, id, rating, sign) {
  const t = (await get(`SELECT rating, reviews FROM ${table} WHERE id = ?`, id));
  if (!t) return;
  const n = t.reviews + sign;
  (await run(`UPDATE ${table} SET rating = ?, reviews = ? WHERE id = ?`, n > 0 ? Math.max(0, Math.min(5, Math.round(((t.rating * t.reviews + sign * rating) / n) * 100) / 100)) : 0, Math.max(n, 0), id));
}
async function rate(r, sign) {
  if (r.hotel_id) {
    (await applyRating("hotels", r.hotel_id, r.rating, sign));
    (await run("UPDATE offers SET rating = h.rating, reviews = h.reviews FROM hotels h WHERE h.id = offers.hotel_id AND offers.hotel_id = ?", r.hotel_id));
  } else (await applyRating("offers", r.offer_id, r.rating, sign));
}
export async function addReview(user, body) {
  return (await tx(async () => {
    (await sweep());
    const b = (await row(Number(body.bookingId)));
    if (!b || b.user_id !== user.id) fail(404, "Réservation introuvable");
    if ((await get("SELECT 1 FROM reviews WHERE booking_id = ?", b.id))) fail(409, "Vous avez déjà laissé un avis pour ce séjour");
    const ok = reviewable(b);
    if (ok !== true) fail(409, ok);
    const r = { booking_id: b.id, user_id: user.id, offer_id: b.offer_id, hotel_id: b.hotel_id, rating: int(body.rating, 1, 5, "Note entre 1 et 5"), comment: text(body.comment, 2000) ?? fail(400, "Écrivez un commentaire") };
    (await insert("reviews", r));
    (await rate(r, 1));
    for (const m of (await managersOf({ hotel_id: b.hotel_id, owner_id: (await offerOwner(b)) }))) (await notify(m, "{name} a laissé un avis ({n}/5)", { name: fullName(user), n: r.rating }, "/gestion?tab=reviews"));
  }));
}
export async function replyReview(user, id, body) {
  const r = (await get("SELECT * FROM reviews WHERE id = ?", id)) ?? fail(404, "Avis introuvable");
  const b = (await row(r.booking_id));
  if (!(await isManager(user, b))) fail(403, "Accès réservé");
  if (r.reply) fail(409, "Vous avez déjà répondu à cet avis");
  (await update("reviews", id, { reply: text(body.reply, 2000) ?? fail(400, "Écrivez une réponse"), reply_at: new Date().toISOString() }));
  (await notify(r.user_id, "Vous avez reçu une réponse à votre avis.", {}, "/compte?tab=reviews"));
}
export const deleteReview = async (id) => (await tx(async () => {
  const r = (await get("SELECT * FROM reviews WHERE id = ?", id)) ?? fail(404, "Avis introuvable");
  (await run("DELETE FROM reviews WHERE id = ?", id));
  (await rate(r, -1));
}));

// ── Chiffres ────────────────────────────────────────────────
export async function earnings(user) {
  const rows = (await all("SELECT p.*, b.offer_id, o.title FROM payments p JOIN bookings b ON b.id = p.booking_id JOIN offers o ON o.id = b.offer_id WHERE o.owner_id = ? AND p.method <> 'CASH'", user.id));
  const sum = (l) => l.reduce((s, p) => ({ gross: s.gross + p.amount - p.refunded, commission: s.commission + p.commission - p.commission_refunded, count: s.count + 1 }), { gross: 0, commission: 0, count: 0 });
  const t = sum(rows);
  return {
    ...t, net: t.gross - t.commission,
    byOffer: [...new Set(rows.map((r) => r.offer_id))].map((id) => { const l = rows.filter((r) => r.offer_id === id), s = sum(l); return { id, title: l[0].title, ...s, net: s.gross - s.commission }; }),
  };
}
export async function hotelStats(id) {
  const rooms = (await all("SELECT id, status FROM offers WHERE hotel_id = ? AND status IN ('active','inactive')", id));
  const month = today().slice(0, 7);
  const bs = (await all("SELECT * FROM bookings WHERE hotel_id = ? AND status IN ('PAID','CONFIRMED','COMPLETED')", id));
  const day = (n) => { const d = new Date(`${today()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const stays = (await all("SELECT x.offer_id AS o, b.start_date AS f, b.end_date AS t FROM booking_units x JOIN bookings b ON b.id = x.booking_id WHERE b.hotel_id = ? AND b.status IN ('PAID','CONFIRMED','COMPLETED')", id));
  const occupied = (d) => new Set(stays.filter((x) => x.f <= d && x.t > d).map((x) => x.o)).size;
  const pct = (n) => (rooms.length ? Math.round((100 * n) / rooms.length) : 0);
  const days = Array.from({ length: 30 }, (_, i) => occupied(day(i)));
  return {
    rooms: rooms.length, open: rooms.filter((r) => r.status === "active").length, bookings: bs.length, monthBookings: bs.filter((b) => b.created_at.startsWith(month)).length,
    revenue: bs.reduce((s, b) => s + b.total, 0), monthRevenue: bs.filter((b) => b.created_at.startsWith(month)).reduce((s, b) => s + b.total, 0),
    active: bs.filter((b) => b.status === "CONFIRMED").length, occupancy: pct(days.reduce((s, n) => s + n, 0) / 30),
    week: Array.from({ length: 7 }, (_, i) => ({ date: day(i), value: pct(days[i]) })),
  };
}
