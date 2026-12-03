// Accès à la base. Sur ton PC : un fichier SQLite. En ligne : Turso (même langage SQL).
import { AsyncLocalStorage } from "node:async_hooks";
import { SCHEMA } from "./schema.js";
import { seed } from "./seed.js";

const ONLINE = process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL;
if (!ONLINE && process.env.VERCEL) throw new Error("DATABASE_URL manquant : la base en ligne n'est pas configurée");
const current = new AsyncLocalStorage(); // transaction en cours

const plain = (r) => (r ? Object.fromEntries(Object.keys(r).map((k) => [k, r[k]])) : undefined);

async function openOnline(url) {
  // La version « web » n'utilise que HTTPS : aucun module natif à installer en ligne.
  const { createClient } = url.startsWith("file:") ? await import("@libsql/client") : await import("@libsql/client/web");
  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN });
  const exec = async (sql, args) => {
    const r = await (current.getStore() ?? client).execute({ sql, args });
    return { rows: r.rows.map((row) => Object.fromEntries(r.columns.map((c) => [c, row[c]]))), id: Number(r.lastInsertRowid ?? 0) };
  };
  const transaction = async (fn) => {
    const t = await client.transaction("write");
    try {
      const out = await current.run(t, fn);
      await t.commit();
      return out;
    } catch (e) {
      if (!t.closed) await t.rollback().catch(() => {});
      throw e;
    } finally { t.close(); }
  };
  return { exec, transaction, script: (sql) => client.executeMultiple(sql) };
}

async function openLocal() {
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdirSync } = await import("node:fs");
  const path = await import("node:path");
  const dir = process.env.DATA_DIR ?? path.join(import.meta.dirname, "data");
  mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, "hh-v2.sqlite"));
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;");
  // Une seule connexion : pendant une transaction, les autres demandes attendent leur tour.
  let queue = Promise.resolve();
  const turn = (fn) => { const p = queue.then(fn); queue = p.catch(() => {}); return p; };
  const direct = (sql, args) => {
    const st = db.prepare(sql);
    if (st.columns().length) return { rows: st.all(...args).map(plain), id: 0 };
    return { rows: [], id: Number(st.run(...args).lastInsertRowid) };
  };
  const exec = (sql, args) => (current.getStore() ? Promise.resolve(direct(sql, args)) : turn(() => direct(sql, args)));
  const transaction = (fn) => turn(async () => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const out = await current.run(db, fn);
      db.exec("COMMIT");
      return out;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  });
  return { exec, transaction, script: async (sql) => db.exec(sql) };
}

const base = ONLINE ? await openOnline(ONLINE) : await openLocal();

export const all = async (sql, ...args) => (await base.exec(sql, args)).rows;
export const get = async (sql, ...args) => (await base.exec(sql, args)).rows[0];
export const run = async (sql, ...args) => { await base.exec(sql, args); };
/** Tout réussit, ou rien n'est enregistré. */
export const tx = (fn) => (current.getStore() ? fn() : base.transaction(fn));

/** INSERT à partir d'un objet { colonne: valeur } ; renvoie l'identifiant créé. */
export async function insert(table, row) {
  const k = Object.keys(row);
  return (await base.exec(`INSERT INTO ${table} (${k.join(",")}) VALUES (${k.map(() => "?").join(",")})`, Object.values(row))).id;
}
/** UPDATE à partir d'un objet ; les noms de colonnes viennent du code, jamais de l'utilisateur. */
export async function update(table, id, row) {
  const k = Object.keys(row);
  if (k.length) await base.exec(`UPDATE ${table} SET ${k.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...Object.values(row), id]);
}

/** Crée les tables et les données d'exemple si la base est vide. */
export async function setup() {
  await base.script(SCHEMA);
  if (!(await all("PRAGMA table_info(files)")).some((c) => c.name === "data")) await run("ALTER TABLE files ADD COLUMN data BLOB");
  if (!(await get("SELECT 1 AS x FROM users LIMIT 1"))) await tx(() => seed({ insert }));
}
if (!ONLINE) await setup();
