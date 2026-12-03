// Accès SQLite (intégré à Node, sans dépendance).
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { SCHEMA } from "./schema.js";
import { seed } from "./seed.js";

export const DATA_DIR = process.env.DATA_DIR ?? path.join(import.meta.dirname, "data");
mkdirSync(path.join(DATA_DIR, "files"), { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, "hh-v2.sqlite"));
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
db.exec(SCHEMA);

export const get = (sql, ...p) => db.prepare(sql).get(...p);
export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);

let depth = 0;
/** Tout réussit, ou rien n'est enregistré. */
export function tx(fn) {
  if (depth) return fn();
  db.exec("BEGIN IMMEDIATE");
  depth = 1;
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  } finally {
    depth = 0;
  }
}

/** INSERT à partir d'un objet { colonne: valeur }. */
export function insert(table, row) {
  const k = Object.keys(row);
  return run(`INSERT INTO ${table} (${k.join(",")}) VALUES (${k.map(() => "?").join(",")})`, ...Object.values(row)).lastInsertRowid;
}
/** UPDATE à partir d'un objet ; les noms de colonnes viennent du code, jamais de l'utilisateur. */
export function update(table, id, row) {
  const k = Object.keys(row);
  if (k.length) run(`UPDATE ${table} SET ${k.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, ...Object.values(row), id);
}

if (!get("SELECT 1 FROM users LIMIT 1")) tx(() => seed({ insert, get }));
