// Offres et hôtels : recherche, détail, création, modification.
import { randomUUID } from "node:crypto";
import { all, get, insert, run, tx, update } from "./db.js";
import { fail, int, list, need, num, text } from "./http.js";
import { managedHotels, managesOffer, isAdmin } from "./users.js";
import { BLOCKING, RULES, isPlatform } from "../shared/price-units.js";
import { isDate, nightsBetween } from "../shared/pricing.js";
import { checkFiles } from "./files.js";

const P = JSON.parse;
export function toOffer(r, { showPrice } = {}) {
  const { owner_id, hotel_id, parent_id, images, amenities, features, extras, featured, valid_from, valid_to, price, created_at, ...o } = r;
  return {
    ...o, ownerId: owner_id, hotelId: hotel_id, parentId: parent_id, images: P(images), amenities: P(amenities), features: P(features), extras: P(extras),
    featured: !!featured, validFrom: valid_from, validTo: valid_to, createdAt: created_at,
    // Le prix n'est jamais envoyé pour les services qui ne l'affichent pas.
    price: RULES[r.platform].publicPrices || (showPrice && RULES[r.platform].paid) ? price : null,
  };
}
export const toHotel = (h) => h && ({
  id: h.id, name: h.name, description: h.description, country: h.country, city: h.city, address: h.address, lat: h.lat, lng: h.lng, email: h.email, phone: h.phone,
  images: P(h.images), amenities: P(h.amenities), rating: h.rating, reviews: h.reviews, receptionOpen: h.reception_open, receptionClose: h.reception_close,
  cancellationPolicy: h.cancellation_policy, privatizationPrice: h.privatization_price, active: !!h.active,
});
export const offerRow = async (id) => (await get("SELECT * FROM offers WHERE id = ? AND status <> 'deleted'", id));
export const hotelRow = async (id) => (await get("SELECT * FROM hotels WHERE id = ?", id));

/** Le logement est-il libre ? (compte aussi maisons entières et hôtels privatisés) */
export async function isFree(offerId, from, to, exceptBooking = 0) {
  return !(await get(
    `SELECT 1 FROM booking_units u JOIN bookings b ON b.id = u.booking_id WHERE u.offer_id = ? AND b.id <> ? AND b.status IN (${BLOCKING.map(() => "?").join(",")}) AND b.start_date < ? AND b.end_date > ? LIMIT 1`,
    offerId, exceptBooking, ...BLOCKING, to, from,
  ));
}
/** Tous les logements pris entre deux dates (une seule lecture). */
export const busyIds = async (from, to) => new Set((await all(`SELECT DISTINCT u.offer_id AS id FROM booking_units u JOIN bookings b ON b.id = u.booking_id WHERE b.status IN (${BLOCKING.map(() => "?").join(",")}) AND b.start_date < ? AND b.end_date > ?`, ...BLOCKING, to, from)).map((x) => x.id));
/** Offre ouverte à la réservation (et dont l'hôtel est actif). */
export const isOpen = async (o) => o.status === "active" && (!o.hotel_id || !!(await hotelRow(o.hotel_id))?.active);

// ── Recherche tolérante aux fautes ──────────────────────────
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
export function matches(o, q) {
  const hay = norm([o.title, o.host, o.city, o.district, o.address, o.category, o.description, o.amenities, o.extras].join(" "));
  const words = hay.split(/[^a-z0-9]+/);
  return norm(q).slice(0, 80).split(/\s+/).filter(Boolean).every((w) => hay.includes(w) || (w.length > 3 && words.some((x) => Math.abs(x.length - w.length) <= 1 && distance(x, w) <= 1)));
}
/** Affinité (0-100) entre les centres d'intérêt de deux personnes. */
export function affinity(a, b) {
  const A = new Set(a.map(norm)), B = new Set(b.map(norm));
  if (!A.size || !B.size) return 0;
  const common = [...A].filter((x) => B.has(x)).length;
  return Math.round((100 * common) / new Set([...A, ...B]).size);
}

const csv = (v) => (text(v) ? v.split(",").map((x) => x.trim()).filter(Boolean) : []);

export async function searchOffers(query, user) {
  const platform = query.platform;
  need(isPlatform(platform), "Paramètre platform invalide");
  const rules = RULES[platform];
  const visible = (await all("SELECT * FROM offers WHERE platform = ? AND status = 'active' AND parent_id IS NULL AND (hotel_id IS NULL OR hotel_id IN (SELECT id FROM hotels WHERE active = 1))", platform));
  const today = new Date().toISOString().slice(0, 10);
  let rows = visible.filter((o) => !o.valid_to || o.valid_to >= today);
  const facets = {
    cities: [...new Set(rows.map((o) => o.city))].sort(), categories: [...new Set(rows.map((o) => o.category))].sort(),
    countries: [...new Set(rows.map((o) => o.country))].sort(), maxPrice: rules.publicPrices ? Math.max(0, ...rows.map((o) => o.price)) : null,
  };
  const total = rows.length;
  const { q, city, category, country, hotelId } = query;
  if (text(q)) rows = rows.filter((o) => matches(o, q));
  if (text(city)) rows = rows.filter((o) => o.city === city);
  if (text(category)) rows = rows.filter((o) => o.category === category);
  if (text(country)) rows = rows.filter((o) => o.country === country);
  if (text(hotelId)) rows = rows.filter((o) => o.hotel_id === hotelId);
  if (query.featured === "true") rows = rows.filter((o) => o.featured);
  const guests = num(query.guests), maxPrice = num(query.maxPrice), minRating = num(query.minRating);
  if (guests) rows = rows.filter((o) => o.capacity >= guests);
  if (minRating) rows = rows.filter((o) => o.rating >= minRating);
  if (maxPrice && rules.publicPrices) rows = rows.filter((o) => o.price <= maxPrice);
  const am = csv(query.amenities), fe = csv(query.features);
  if (nightsBetween(query.from, query.to) > 0) {
    const taken = (await busyIds(query.from, query.to));
    const rooms = (await all("SELECT id, parent_id FROM offers WHERE parent_id IS NOT NULL AND status = 'active'"));
    rows = rows.filter((o) => (o.kind === "house" ? rooms.filter((r) => r.parent_id === o.id) : [o]).some((u) => !taken.has(u.id)));
  }

  const tastes = platform === "room-renting" && user?.interests.length ? new Map((await all("SELECT id, interests FROM users WHERE is_host = 1")).map((h) => [h.id, P(h.interests)])) : null;
  let items = rows.map((r) => {
    const o = toOffer(r);
    if (tastes) o.affinity = affinity(user.interests, tastes.get(r.owner_id) ?? []);
    // Pertinence : part des souhaits satisfaits, puis affinité et note.
    const wishes = [...am.map((a) => norm(r.amenities).includes(norm(a))), ...fe.map((f) => o.features.includes(f))];
    o.score = (wishes.length ? (100 * wishes.filter(Boolean).length) / wishes.length : 0) + (o.affinity ?? 0) + (o.featured ? 10 : 0) + o.rating * 4;
    o.allWishes = wishes.every(Boolean);
    return o;
  });
  // KamerStay traite les équipements comme des préférences ; ailleurs ce sont des filtres.
  if (platform !== "house-renting") items = items.filter((o) => o.allWishes);
  const near = num(query.lat) !== undefined && num(query.lng) !== undefined;
  if (near) items.forEach((o) => { o.distance = o.lat == null ? null : km(Number(query.lat), Number(query.lng), o.lat, o.lng); });
  const sorts = {
    note: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
    populaire: (a, b) => b.reviews - a.reviews,
    recent: (a, b) => (b.createdAt > a.createdAt ? 1 : b.createdAt < a.createdAt ? -1 : 0),
    proche: (a, b) => (a.distance ?? 1e9) - (b.distance ?? 1e9),
    ...(rules.publicPrices && { "prix-asc": (a, b) => a.price - b.price, "prix-desc": (a, b) => b.price - a.price }),
  };
  items.sort(sorts[Object.hasOwn(sorts, query.sort ?? "") ? query.sort : ""] ?? ((a, b) => b.score - a.score));
  const found = items.length, limit = Math.min(Math.max(num(query.limit) ?? 9, 1), 100), page = Math.max(Math.floor(num(query.page) ?? 1), 1);
  items = items.slice((page - 1) * limit, page * limit).map(({ score, allWishes, ...o }) => o);
  return { items, found, page, pages: Math.max(1, Math.ceil(found / limit)), total, facets };
}
function km(a, b, c, d) {
  const r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(x)) * 10) / 10;
}

export const childRooms = async (id) => (await all("SELECT * FROM offers WHERE parent_id = ? AND status = 'active'", id));

export const toReview = (r) => ({ id: r.id, bookingId: r.booking_id, rating: r.rating, comment: r.comment, reply: r.reply, createdAt: r.created_at, author: `${r.first_name} ${r.last_name[0]}.`, offerId: r.offer_id, hotelId: r.hotel_id, offerTitle: r.o_title, hotelName: r.h_name });
export const reviewsWhere = async (where, ...p) => (await all(`SELECT r.*, u.first_name, u.last_name, o.title AS o_title, h.name AS h_name FROM reviews r JOIN users u ON u.id = r.user_id LEFT JOIN offers o ON o.id = r.offer_id LEFT JOIN hotels h ON h.id = r.hotel_id WHERE ${where} ORDER BY r.id DESC`, ...p)).map(toReview);

export async function offerDetail(id, user, query) {
  const r = (await offerRow(id));
  const mine = user && r && ((await managesOffer(user, r)) || isAdmin(user));
  if (!r || (r.status !== "active" && !mine && !r.hotel_id) || (r.status === "disabled" && !mine)) fail(404, "Offre introuvable");
  const hotel = r.hotel_id ? toHotel((await hotelRow(r.hotel_id))) : null;
  if (hotel && !hotel.active && !mine) fail(404, "Offre introuvable");
  const dates = nightsBetween(query.from, query.to) > 0;
  const taken = dates ? (await busyIds(query.from, query.to)) : new Set();
  const withFree = (x) => ({ ...toOffer(x, { showPrice: mine }), free: x.status === "active" && !taken.has(x.id) });
  const parent = r.parent_id ? (await offerRow(r.parent_id)) : null;
  const hostRow = r.owner_id ? (await get("SELECT id, first_name, bio, interests, city, kyc_status FROM users WHERE id = ?", r.owner_id)) : null;
  return {
    offer: { ...withFree(r), mine: !!mine, canEdit: !!user && (await managesOffer(user, r)) },
    hotel,
    rooms: (r.kind === "house" ? (await childRooms(r.id)) : []).map(withFree),
    others: hotel ? (await all("SELECT * FROM offers WHERE hotel_id = ? AND id <> ? AND status = 'active'", r.hotel_id, id)).map(withFree) : [],
    parent: parent ? { id: parent.id, title: parent.title } : null,
    host: hostRow ? { id: hostRow.id, name: hostRow.first_name, bio: hostRow.bio, interests: P(hostRow.interests), city: hostRow.city, verified: hostRow.kyc_status === "APPROVED" } : null,
    reviews: hotel ? (await reviewsWhere("r.hotel_id = ?", r.hotel_id)) : (await reviewsWhere("r.offer_id = ?", id)),
    busy: (await all(`SELECT b.start_date AS "from", b.end_date AS "to" FROM booking_units u JOIN bookings b ON b.id = u.booking_id WHERE u.offer_id = ? AND b.status IN (${BLOCKING.map(() => "?").join(",")}) AND b.end_date >= date('now') ORDER BY b.start_date`, id, ...BLOCKING)),
  };
}

// ── Hôtels ──────────────────────────────────────────────────
export async function listHotels(query) {
  let rows = (await all("SELECT * FROM hotels WHERE active = 1 ORDER BY rating DESC"));
  if (text(query.city)) rows = rows.filter((h) => h.city === query.city);
  if (text(query.q)) rows = rows.filter((h) => matches({ title: h.name, city: h.city, address: h.address, description: h.description, amenities: h.amenities }, query.q));
  const prices = (await all("SELECT hotel_id, price FROM offers WHERE hotel_id IS NOT NULL AND status = 'active'"));
  return rows.map((h) => {
    const rooms = prices.filter((r) => r.hotel_id === h.id);
    return { ...toHotel(h), rooms: rooms.length, fromPrice: rooms.length ? Math.min(...rooms.map((r) => r.price)) : null };
  });
}
export async function hotelDetail(id, query, user) {
  const h = (await hotelRow(id));
  if (!h || (!h.active && !(user && (await managedHotels(user)).includes(id)))) fail(404, "Hôtel introuvable");
  const dates = nightsBetween(query.from, query.to) > 0;
  const rooms = (await all("SELECT * FROM offers WHERE hotel_id = ? AND status IN ('active','inactive') ORDER BY number", id));
  const taken = dates ? (await busyIds(query.from, query.to)) : new Set();
  const manager = (await get("SELECT id, first_name, last_name FROM users WHERE role='DIRECTEUR' AND hotel_id = ? AND deleted = 0 AND suspended = 0", id)) ?? (await get("SELECT id, first_name, last_name FROM users WHERE id = ?", h.owner_id));
  return {
    hotel: toHotel(h),
    rooms: rooms.map((r) => ({ ...toOffer(r), free: r.status === "active" && !taken.has(r.id) })),
    canPrivatize: !!h.privatization_price && dates && rooms.length > 0 && rooms.every((r) => !taken.has(r.id)),
    manager: manager ? { id: manager.id, name: `${manager.first_name} ${manager.last_name}` } : null,
    reviews: (await reviewsWhere("r.hotel_id = ?", id)),
  };
}
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export async function updateHotel(user, id, b) {
  if (!(await managedHotels(user)).includes(id)) fail(403, "Accès réservé");
  const row = {};
  for (const [k, c] of [["name", "name"], ["description", "description"], ["country", "country"], ["city", "city"], ["address", "address"], ["email", "email"], ["phone", "phone"], ["cancellationPolicy", "cancellation_policy"]])
    if (b[k] !== undefined) row[c] = text(b[k]) ?? "";
  need(row.name !== "" && row.city !== "", "Nom et ville obligatoires");
  for (const [k, c] of [["receptionOpen", "reception_open"], ["receptionClose", "reception_close"]])
    if (b[k] !== undefined) { need(TIME.test(b[k]), "Heure invalide"); row[c] = b[k]; }
  for (const k of ["lat", "lng"]) if (b[k] !== undefined) row[k] = num(b[k]) ?? null;
  if (b.privatizationPrice !== undefined) row.privatization_price = num(b.privatizationPrice) ? int(b.privatizationPrice, 1, 1e9, "Prix invalide") : null;
  if (b.images !== undefined) row.images = JSON.stringify((await images(b.images, user, 1)));
  if (b.amenities !== undefined) row.amenities = JSON.stringify(list(b.amenities));
  if (b.active !== undefined) row.active = b.active ? 1 : 0;
  (await update("hotels", id, row));
  // Les chambres suivent leur hôtel.
  const h = (await hotelRow(id));
  (await run("UPDATE offers SET host = ?, city = ?, country = ?, district = ? WHERE hotel_id = ?", h.name, h.city, h.country, h.address, id));
  return toHotel(h);
}

// ── Création et modification d'offres ───────────────────────
async function images(v, user, min) {
  const l = list(v, 8);
  need(l.length >= min, min > 1 ? "Ajoutez exactement 5 photos" : "Ajoutez au moins une photo");
  need(l.every((u) => /^https:\/\//.test(u) || /^\/api\/files\//.test(u)), "Photo invalide");
  (await checkFiles(l, user));
  return l;
}
async function offerFields(b, platform, user, creating) {
  const row = {};
  const has = (k) => b[k] !== undefined;
  if (creating || has("title")) { row.title = text(b.title, 160); need(row.title, "Titre obligatoire"); }
  if (creating || has("category")) { row.category = text(b.category, 60); need(row.category, "Type obligatoire"); }
  if (platform !== "hotelhub") {
    if (creating || has("city")) { row.city = text(b.city, 80); need(row.city, "Ville obligatoire"); }
    for (const k of ["country", "district", "address"]) if (has(k)) row[k] = text(b[k], 200) ?? (k === "country" ? "Cameroun" : "");
    for (const k of ["lat", "lng"]) if (has(k)) row[k] = num(b[k]) ?? null;
    for (const [k, c] of [["validFrom", "valid_from"], ["validTo", "valid_to"]]) if (has(k)) { need(!b[k] || isDate(b[k]), "Date invalide"); row[c] = b[k] || null; }
    need(!row.valid_from === !row.valid_to, "Renseignez les deux dates de validité, ou aucune");
    need(!row.valid_from || row.valid_from <= row.valid_to, "La date de fin doit suivre la date de début");
  } else if (creating || has("number")) { row.number = text(String(b.number ?? ""), 10); need(row.number, "Numéro de chambre obligatoire"); }
  if (has("description")) row.description = text(b.description) ?? "";
  if (has("rules")) row.rules = text(b.rules) ?? "";
  if (RULES[platform].paid && (creating || has("price"))) row.price = int(b.price, 1, 100_000_000, "Prix par nuit invalide");
  if (creating || has("capacity")) row.capacity = int(b.capacity, 1, 50, "Capacité invalide");
  for (const k of ["bedrooms", "surface"]) if (has(k)) row[k] = b[k] ? int(b[k], 1, 100_000, "Nombre invalide") : null;
  if (creating || has("images")) row.images = JSON.stringify((await images(b.images, user, platform === "room-renting" && creating ? 5 : 1)));
  if (has("video")) { row.video = text(b.video) ?? null; if (row.video) { need(/^\/api\/files\//.test(row.video), "Vidéo invalide"); (await checkFiles([row.video], user)); } }
  for (const k of ["amenities", "features"]) if (has(k)) row[k] = JSON.stringify(list(b[k]));
  if (has("extras")) row.extras = JSON.stringify((Array.isArray(b.extras) ? b.extras : []).map((x) => ({ title: text(x?.title, 120), description: text(x?.description, 500) ?? "", category: text(x?.category, 40) ?? "Partage" })).filter((x) => x.title).slice(0, 10));
  return row;
}
export async function createOffer(user, b) {
  const platform = b.platform;
  need(isPlatform(platform), "Service inconnu");
  const row = (await offerFields(b, platform, user, true));
  const id = `${{ hotelhub: "hh", "house-renting": "hr", "room-renting": "rr" }[platform]}-${randomUUID().slice(0, 8)}`;
  const common = { ...row, id, platform, host: user.firstName };
  if (platform === "hotelhub") {
    const hotelId = text(b.hotelId) ?? user.hotelId;
    if (!(await managedHotels(user)).includes(hotelId)) fail(403, "Accès réservé");
    const h = (await hotelRow(hotelId));
    need(!(await get("SELECT 1 FROM offers WHERE hotel_id = ? AND number = ? AND status <> 'deleted'", hotelId, row.number)), "Ce numéro de chambre existe déjà");
    Object.assign(common, { hotel_id: hotelId, kind: "room", host: h.name, city: h.city, country: h.country, district: h.address, lat: h.lat, lng: h.lng, rating: h.rating, reviews: h.reviews });
  } else {
    if (!user.isHost) fail(403, "Faites d'abord vérifier votre identité pour devenir hôte");
    common.owner_id = user.id;
  }
  if (platform !== "room-renting" || b.kind !== "house") { (await insert("offers", common)); return toOffer((await offerRow(id)), { showPrice: true }); }
  // Maison d'hôtes : au moins une chambre, et la surface totale couvre les chambres.
  const rooms = (Array.isArray(b.rooms) ? b.rooms : []).slice(0, 20);
  need(rooms.length >= 1, "Une maison doit contenir au moins une chambre");
  need(row.surface, "Indiquez la surface totale de la maison");
  const parsed = rooms.map((r) => ({ title: text(r.title, 120) ?? fail(400, "Titre de chambre obligatoire"), surface: int(r.surface, 1, 10_000, "Surface de chambre invalide"), capacity: int(r.capacity ?? 2, 1, 20, "Capacité invalide") }));
  need(parsed.reduce((s, r) => s + r.surface, 0) <= row.surface, "La surface totale doit couvrir celle des chambres");
  (await tx(async () => {
    (await insert("offers", { ...common, kind: "house", bedrooms: parsed.length, capacity: parsed.reduce((s, r) => s + r.capacity, 0) }));
    for (const [i, r] of parsed.entries()) (await insert("offers", { ...common, ...r, id: `${id}-${i + 1}`, kind: "room", parent_id: id, category: "Chambre d'Hôte", extras: "[]", bedrooms: null }));
  }));
  return toOffer((await offerRow(id)), { showPrice: true });
}
export async function editOffer(user, id, b) {
  const o = (await offerRow(id)) ?? fail(404, "Offre introuvable");
  if (!(await managesOffer(user, o))) fail(403, "Accès réservé");
  const row = (await offerFields(b, o.platform, user, false));
  if (b.status !== undefined) {
    need(["active", "inactive"].includes(b.status), "Statut invalide");
    if (o.status === "disabled") fail(403, "Cette annonce a été désactivée par un administrateur");
    row.status = b.status;
  }
  if (row.number) need(!(await get("SELECT 1 FROM offers WHERE hotel_id = ? AND number = ? AND id <> ? AND status <> 'deleted'", o.hotel_id, row.number, id)), "Ce numéro de chambre existe déjà");
  (await update("offers", id, row));
  return toOffer((await offerRow(id)), { showPrice: true });
}
export const hasActiveBooking = async (id) => !!(await get(`SELECT 1 FROM booking_units u JOIN bookings b ON b.id = u.booking_id WHERE (u.offer_id = ? OR u.offer_id IN (SELECT id FROM offers WHERE parent_id = ?)) AND b.status IN (${BLOCKING.map(() => "?").join(",")}) LIMIT 1`, id, id, ...BLOCKING));
export async function removeOffer(user, id) {
  const o = (await offerRow(id)) ?? fail(404, "Offre introuvable");
  if (!(await managesOffer(user, o))) fail(403, "Accès réservé");
  if ((await hasActiveBooking(id))) fail(409, "Des réservations sont en cours : annulez-les d'abord");
  (await run("UPDATE offers SET status = 'deleted' WHERE id = ? OR parent_id = ?", id, id));
}
export const managedOffers = async (user) => {
  const hotels = (await managedHotels(user));
  const rows = hotels.length ? (await all(`SELECT * FROM offers WHERE status <> 'deleted' AND hotel_id IN (${hotels.map(() => "?").join(",")}) ORDER BY number`, ...hotels)) : (await all("SELECT * FROM offers WHERE status <> 'deleted' AND owner_id = ? ORDER BY created_at DESC, id", user.id));
  return rows.map((r) => ({ ...toOffer(r, { showPrice: true }) }));
};
