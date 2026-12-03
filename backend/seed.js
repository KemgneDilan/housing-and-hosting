// Données de démonstration reprises des trois projets d'origine.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { hashPassword } from "./password.js";
import { HOUSES } from "./seed-data/houses.js";

const load = (f) => JSON.parse(readFileSync(new URL(`./seed-data/${f}`, import.meta.url)));
const J = JSON.stringify;
export const DEMO_PASSWORD = "demo1234";

export async function seed({ insert }) {
  // En ligne, les comptes d'exemple ont un mot de passe inconnu, sauf si DEMO_PASSWORD est choisi.
  const hash = hashPassword(process.env.DEMO_PASSWORD || (process.env.NODE_ENV === "production" || process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL ? randomBytes(24).toString("hex") : DEMO_PASSWORD));
  const user = async (first_name, last_name, email, more = {}) => (await insert("users", { first_name, last_name, email, password_hash: hash, ...more }));

  await user("Démo", "Voyageur", "demo@housing.cm", { city: "Douala", phone: "670000001", interests: J(["cuisine local", "randonnée", "lecture", "voyages"]) });
  await user("Super", "Admin", "superadmin@housing.cm", { role: "SUPERADMIN", city: "Yaoundé" });
  await user("Alice", "Admin", "admin@housing.cm", { role: "ADMIN", city: "Yaoundé" });
  const pdg = await user("Paul", "PDG", "pdg@housing.cm", { role: "PDG", city: "Douala" });

  // HotelHub
  const coords = { Douala: [4.0511, 9.7679], Yaoundé: [3.8667, 11.5167], Kribi: [2.9333, 9.9167] };
  for (const h of load("hotels.json")) {
    await insert("hotels", {
      id: h.id, owner_id: pdg, name: h.name, description: h.description, country: h.country, city: h.city, address: h.address,
      lat: h.location.lat, lng: h.location.lng, email: `contact.${h.id}@housing.cm`, phone: "+237 699 00 00 00",
      images: J([h.image, ...h.images.filter((i) => i !== h.image)]), amenities: J(h.amenities), rating: h.rating, reviews: h.reviewCount,
      reception_open: h.receptionHours.open, reception_close: h.receptionHours.close, cancellation_policy: h.cancellationPolicy,
      privatization_price: h.prixPrivatisationParNuit ?? null, active: h.actif ? 1 : 0,
    });
    for (const r of h.rooms)
      await insert("offers", {
        id: `hh-${r.id}`, platform: "hotelhub", hotel_id: h.id, kind: "room", number: String(r.numero), title: `${r.type} — N°${r.numero}`, host: h.name,
        category: r.type, country: h.country, city: h.city, district: h.address, lat: (coords[h.city] ?? [])[0] ?? h.location.lat, lng: (coords[h.city] ?? [])[1] ?? h.location.lng,
        description: r.description, price: r.prixParNuit, capacity: r.capacite, rating: h.rating, reviews: h.reviewCount,
        images: J([...r.images, h.image]), amenities: J(r.equipements.map((e) => (e === "Clim" ? "Climatisation" : e))),
        status: r.statut === "DISPONIBLE" ? "active" : "inactive", featured: h.rating >= 4.8 ? 1 : 0,
      });
  }
  await user("Diane", "Directrice", "directeur@housing.cm", { role: "DIRECTEUR", hotel_id: "h1", created_by: pdg, phone: "699000001" });
  for (const [name, role] of [["Marc Essomba", "Réceptionniste"], ["Julie Ngono", "Gouvernante"], ["Alain Fotso", "Chef de cuisine"]])
    await insert("staff", { hotel_id: "h1", name, role, contact: "+237 677 00 00 00" });

  // House Renting (KamerStay)
  const houseCoords = { Kribi: [2.94, 9.91], Yaoundé: [3.87, 11.51], Douala: [4.05, 9.7], Buea: [4.15, 9.24], Limbé: [4.02, 9.21], Bafoussam: [5.48, 10.42] };
  const houseHost = await user("Henri", "Hôte", "hote.maison@housing.cm", { is_host: 1, kyc_status: "APPROVED", phone: "699000002", city: "Kribi" });
  for (const [i, o] of HOUSES.entries()) {
    const [lat, lng] = houseCoords[o.city] ?? [4, 10];
    await insert("offers", {
      id: o.id, platform: "house-renting", owner_id: houseHost, title: o.title, host: o.host, category: o.category, city: o.city, district: o.district,
      lat: lat + i * 0.004, lng: lng + i * 0.004, description: o.description, price: o.price, capacity: o.capacity, bedrooms: o.bedrooms ?? null, surface: o.surface ?? null,
      rating: o.rating, reviews: o.reviews, images: J(o.images), amenities: J(o.amenities), features: J(i % 2 ? ["Calme", "Idéal familles"] : ["Vue mer", "Idéal télétravail"]),
      extras: J(o.extras ?? []), featured: o.featured ? 1 : 0,
    });
  }

  // Room Renting (Loomdaah)
  const L = load("loomdaah.json");
  const hosts = {};
  for (const [i, u] of L.users.entries()) {
    const [first, last] = u.username.split("_");
    hosts[u.id] = { id: await user(first, last ?? "Hôte", i === 0 ? "hote@housing.cm" : u.email.replace("loomdaah.com", "housing.cm"), { is_host: 1, kyc_status: "APPROVED", phone: u.phone, city: u.city, bio: u.bio ?? "", interests: J(u.interests ?? []) }), name: first };
  }
  const host = (id) => hosts[id] ?? Object.values(hosts)[0];
  const base = (o) => ({
    platform: "room-renting", owner_id: host(o.hostId).id, host: host(o.hostId).name, city: o.city, district: o.quartier ?? "", address: o.location ?? "",
    lat: o.lat, lng: o.lng, description: o.description, images: J(o.images), amenities: J(o.amenities ?? []), rules: o.rules ?? "",
  });
  for (const o of L.listings)
    await insert("offers", {
      ...base(o), id: `rr-${o.id}`, title: o.title, category: o.type, rating: o.rating, reviews: o.reviewsCount, capacity: 3, featured: o.rating >= 4.9 ? 1 : 0,
      extras: J((o.communityServices ?? []).map(({ title, description, category }) => ({ title, description, category }))),
    });
  for (const h of L.houses) {
    await insert("offers", { ...base(h), id: `rr-${h.id}`, kind: "house", title: h.title, category: "Maison d'Hôtes", capacity: 3, rating: 4.8, reviews: 24, featured: 1, extras: J([{ title: "Dîner sur la plage", description: "Un repas partagé avec vos hôtes au coucher du soleil.", category: "Partage" }]) });
    for (const r of L.rooms.filter((x) => h.roomsIds.includes(x.id)))
      await insert("offers", { ...base({ ...h, ...r, description: r.description }), id: `rr-${r.id}`, kind: "room", parent_id: `rr-${h.id}`, title: r.title, category: "Chambre d'Hôte", capacity: r.capacity, surface: r.surface, rating: 4.8, reviews: 24 });
  }

  for (const [k, v] of Object.entries({
    rates: { XAF: 1, EUR: 0.001524, USD: 0.001644, NGN: 1.17, KES: 0.225 },
    commission_pct: 10, refund_full_days: 7, refund_partial_days: 2, refund_partial_pct: 50,
  })) await insert("settings", { key: k, value: J(v) });
}
