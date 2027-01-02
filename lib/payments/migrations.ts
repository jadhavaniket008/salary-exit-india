/**
 * Versioned SQL migrations from db/migrations (NNNN_name.up.sql / .down.sql).
 * Used by scripts/db-migrate.ts and by tests; never by the running site.
 */

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { sha256Hex } from "./signature";
import type { SqlClient, SqlExecutor } from "./sql";

export type Migration = { version: number; name: string; up: string; down: string; checksum: string };

const FILE = /^(\d{4})_([a-z0-9_]+)\.up\.sql$/;
const LOCK_KEY = 727_274;

export const MIGRATIONS_DIR = path.join(process.cwd(), "db", "migrations");

export function loadMigrations(dir: string = MIGRATIONS_DIR): Migration[] {
  // Line endings are normalised so a CRLF checkout keeps the same checksum.
  const read = (file: string) => readFileSync(path.join(dir, file), "utf8").replace(/\r\n/g, "\n");
  return readdirSync(dir)
    .filter((file) => FILE.test(file))
    .sort()
    .map((file) => {
      const [, version, name] = FILE.exec(file)!;
      const up = read(file);
      return {
        version: Number(version),
        name,
        up,
        down: read(file.replace(/\.up\.sql$/, ".down.sql")),
        checksum: sha256Hex(up),
      };
    });
}

const ensureTable = (db: SqlExecutor) =>
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version integer PRIMARY KEY,
    name text NOT NULL,
    checksum text NOT NULL,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);

const applied = (db: SqlExecutor) =>
  db.query<{ version: number; checksum: string }>("SELECT version, checksum FROM schema_migrations ORDER BY version");

export async function migrationStatus(db: SqlClient, migrations: Migration[]) {
  await ensureTable(db);
  const done = new Map((await applied(db)).map((row) => [row.version, row.checksum]));
  return migrations.map((m) => ({
    version: m.version,
    name: m.name,
    applied: done.has(m.version),
    changed: done.has(m.version) && done.get(m.version) !== m.checksum,
  }));
}

/** Applies pending migrations, one transaction each. Returns the names applied. */
export async function migrateUp(db: SqlClient, migrations: Migration[]): Promise<string[]> {
  await ensureTable(db);
  const ran: string[] = [];
  for (const migration of migrations) {
    await db.transaction(async (tx) => {
      await tx.query("SELECT pg_advisory_xact_lock($1::int)", [LOCK_KEY]);
      const [existing] = await tx.query<{ checksum: string }>(
        "SELECT checksum FROM schema_migrations WHERE version = $1::int",
        [migration.version]
      );
      if (existing) {
        if (existing.checksum !== migration.checksum) {
          throw new Error(`Migration ${migration.version} changed after it was applied.`);
        }
        return;
      }
      await tx.exec(migration.up);
      await tx.query("INSERT INTO schema_migrations (version, name, checksum) VALUES ($1::int, $2, $3)", [
        migration.version,
        migration.name,
        migration.checksum,
      ]);
      ran.push(migration.name);
    });
  }
  return ran;
}

/** Rolls back the latest applied migration. Refuses to drop orders unless told to. */
export async function migrateDown(
  db: SqlClient,
  migrations: Migration[],
  { destroyData = false }: { destroyData?: boolean } = {}
): Promise<string | null> {
  await ensureTable(db);
  const latest = (await applied(db)).at(-1);
  if (!latest) return null;
  const migration = migrations.find((m) => m.version === latest.version);
  if (!migration) throw new Error(`No files for applied migration ${latest.version}.`);
  await db.transaction(async (tx) => {
    await tx.query("SELECT pg_advisory_xact_lock($1::int)", [LOCK_KEY]);
    const [ordersTable] = await tx.query<{ present: boolean }>("SELECT to_regclass('orders') IS NOT NULL AS present");
    if (migration.version === 1 && ordersTable.present && !destroyData) {
      const [orders] = await tx.query<{ count: number }>("SELECT count(*)::int AS count FROM orders");
      if (orders.count > 0) {
        throw new Error(`Refusing to roll back: ${orders.count} orders exist. Back up, then pass --destroy-data.`);
      }
    }
    const [surveyTable] = await tx.query<{ present: boolean }>(
      "SELECT to_regclass('survey_contributions') IS NOT NULL AS present"
    );
    if (migration.version === 2 && surveyTable.present && !destroyData) {
      const [rows] = await tx.query<{ count: number }>("SELECT count(*)::int AS count FROM survey_contributions");
      if (rows.count > 0) {
        throw new Error(`Refusing to roll back: ${rows.count} survey contributions exist. Back up, then pass --destroy-data.`);
      }
    }
    await tx.exec(migration.down);
    await tx.query("DELETE FROM schema_migrations WHERE version = $1::int", [migration.version]);
  });
  return migration.name;
}
