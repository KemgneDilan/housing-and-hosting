// À lancer UNE fois pour préparer la base en ligne : npm run setup:online
// Crée les tables, les annonces d'exemple et ton compte super-administrateur.
import { get, insert, run, setup } from "./db.js";
import { hashPassword } from "./password.js";

const { ADMIN_EMAIL, ADMIN_PASSWORD, DATABASE_URL, TURSO_DATABASE_URL } = process.env;
if (!DATABASE_URL && !TURSO_DATABASE_URL) throw new Error("DATABASE_URL manque dans backend/.env.online");
if (!/^\S+@\S+\.\S+$/.test(ADMIN_EMAIL ?? "") || (ADMIN_PASSWORD ?? "").length < 12) throw new Error("Mets ADMIN_EMAIL et ADMIN_PASSWORD (12 caractères minimum) dans backend/.env.online");
await setup();
const hash = hashPassword(ADMIN_PASSWORD);
const found = await get("SELECT id FROM users WHERE email = ?", ADMIN_EMAIL);
if (found) await run("UPDATE users SET role = 'SUPERADMIN', password_hash = ?, deleted = 0, suspended = 0 WHERE id = ?", hash, found.id);
else await insert("users", { first_name: "Super", last_name: "Admin", email: ADMIN_EMAIL.toLowerCase(), password_hash: hash, role: "SUPERADMIN" });
const { n } = await get("SELECT COUNT(*) AS n FROM offers");
console.log(`Base en ligne prête : ${n} annonces. Super-administrateur : ${ADMIN_EMAIL}`);
process.exit(0);
