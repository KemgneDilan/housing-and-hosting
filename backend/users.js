import { all, get, insert } from "./db.js";
import { fail } from "./http.js";

export const publicUser = (r) => r && ({
  id: r.id, firstName: r.first_name, lastName: r.last_name, email: r.email, role: r.role, isHost: !!r.is_host, kycStatus: r.kyc_status,
  hotelId: r.hotel_id, phone: r.phone ?? "", city: r.city ?? "", address: r.address ?? "", gender: r.gender ?? "", birthDate: r.birth_date ?? "", bio: r.bio ?? "",
  interests: JSON.parse(r.interests), suspended: !!r.suspended, createdAt: r.created_at,
});
/** Utilisateur utilisable : ni suspendu, ni supprimé. */
export const findUserById = (id) => publicUser(get("SELECT * FROM users WHERE id = ? AND suspended = 0 AND deleted = 0", id)) ?? null;
export const fullName = (u) => `${u.firstName ?? u.first_name} ${u.lastName ?? u.last_name}`;

export const isAdmin = (u) => u.role === "ADMIN" || u.role === "SUPERADMIN";
export const requireRole = (u, ...roles) => roles.includes(u.role) || fail(403, "Accès réservé");
export const requireAdmin = (u) => isAdmin(u) || fail(403, "Accès réservé");

/** Hôtels que cette personne gère. */
export const managedHotels = (u) =>
  u.role === "PDG" ? all("SELECT id FROM hotels WHERE owner_id = ?", u.id).map((h) => h.id) : u.role === "DIRECTEUR" && u.hotelId ? [u.hotelId] : [];
export const managesOffer = (u, o) => (o.hotel_id ? managedHotels(u).includes(o.hotel_id) : o.owner_id === u.id);
/** Personnes à prévenir pour une offre ou un hôtel. */
export function managersOf({ owner_id, hotel_id }) {
  if (!hotel_id) return owner_id ? [owner_id] : [];
  const dirs = all("SELECT id FROM users WHERE role = 'DIRECTEUR' AND hotel_id = ? AND deleted = 0", hotel_id).map((d) => d.id);
  return dirs.length ? dirs : [get("SELECT owner_id FROM hotels WHERE id = ?", hotel_id)?.owner_id].filter(Boolean);
}
export const notify = (userId, text, params = {}, link = null) => insert("notifications", { user_id: userId, text, params: JSON.stringify(params), link });
export const setting = (k) => JSON.parse(get("SELECT value FROM settings WHERE key = ?", k).value);
export const balance = (id) => get("SELECT COALESCE(SUM(amount),0) AS s FROM wallet_tx WHERE user_id = ?", id).s;
export const walletTx = (user_id, amount, type, booking_id = null) => amount && insert("wallet_tx", { user_id, amount, type, booking_id });
export const adminLog = (admin, action, target, details = "") => insert("admin_log", { admin_id: admin.id, action, target: String(target), details });
