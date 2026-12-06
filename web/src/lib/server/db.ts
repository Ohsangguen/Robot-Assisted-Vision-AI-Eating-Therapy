import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * The app's database on the owner's PC: one SQLite file next to the kept sessions (~/mealo-sessions/mealo.db).
 * One table of rows (tbl, key, json): the caregiver web's own tables (clients, keys, menus, foods, sessions, notes, familyNotes),
 * a row per person / date / meal, so two devices never overwrite each other's rows. `rev` grows with every write; a device asks
 * for "everything after rev N". A deleted row stays as a row without json, so other devices learn of it.
 * Only when the app server runs (MEALO_SERVER, scripts/server/serve.mjs); a deployed site has no database.
 */
export const TABLES = ["clients", "keys", "menus", "foods", "sessions", "notes", "familyNotes", "videos"] as const;
export type Table = (typeof TABLES)[number];
export type Op = { t: Table; k: string; v: unknown | null };

type Statement = { run: (...a: unknown[]) => unknown; all: (...a: unknown[]) => unknown[]; get: (...a: unknown[]) => unknown };
type Database = { exec: (sql: string) => void; prepare: (sql: string) => Statement };

export const dbEnabled = () => process.env.MEALO_SERVER === "1";
const DIR = process.env.MEALO_SESSIONS_DIR ?? path.join(os.homedir(), "mealo-sessions");
export const DB_FILE = path.join(DIR, "mealo.db");
const store = globalThis as typeof globalThis & { __mealoDb?: Database };

function db(): Database {
  if (store.__mealoDb) return store.__mealoDb;
  fs.mkdirSync(DIR, { recursive: true });
  // asked for by name at run time: the bundler does not know this built-in module yet
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as unknown as { DatabaseSync: new (file: string) => Database };
  const d = new DatabaseSync(DB_FILE);
  d.exec("PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS rows (tbl TEXT NOT NULL, key TEXT NOT NULL, json TEXT, rev INTEGER NOT NULL, at TEXT NOT NULL, PRIMARY KEY (tbl, key)); CREATE INDEX IF NOT EXISTS rows_rev ON rows (rev);");
  store.__mealoDb = d;
  return d;
}

export const rev = (): number => (db().prepare("SELECT COALESCE(MAX(rev), 0) AS r FROM rows").get() as { r: number }).r;

/** Rows written after `since` (deleted ones as v: null; none of those on a first read). */
export function read(since: number): { rev: number; rows: Op[] } {
  const list = db().prepare("SELECT tbl, key, json FROM rows WHERE rev > ? ORDER BY rev").all(since) as { tbl: Table; key: string; json: string | null }[];
  const rows = list.filter((r) => since > 0 || r.json !== null).map((r) => ({ t: r.tbl, k: r.key, v: r.json === null ? null : (JSON.parse(r.json) as unknown) }));
  return { rev: rev(), rows };
}

export function write(ops: Op[]): number {
  const d = db();
  const put = d.prepare("INSERT INTO rows (tbl, key, json, rev, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (tbl, key) DO UPDATE SET json = excluded.json, rev = excluded.rev, at = excluded.at");
  d.exec("BEGIN IMMEDIATE");
  try {
    let r = rev();
    const at = new Date().toISOString();
    for (const op of ops) put.run(op.t, op.k, op.v === null ? null : JSON.stringify(op.v), ++r, at);
    d.exec("COMMIT");
    return r;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}
