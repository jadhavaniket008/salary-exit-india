/**
 * Migration runner. Needs DATABASE_URL (never printed).
 *
 *   npx tsx scripts/db-migrate.ts status
 *   npx tsx scripts/db-migrate.ts up
 *   npx tsx scripts/db-migrate.ts down --yes [--destroy-data]
 *
 * To read the URL from a file: npx tsx --env-file=.env.local scripts/db-migrate.ts up
 */

import { loadMigrations, migrateDown, migrateUp, migrationStatus } from "../lib/payments/migrations";
import { postgresClient } from "../lib/payments/sql";

async function main(): Promise<number> {
  const [command, ...flags] = process.argv.slice(2);
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error("DATABASE_URL is not set.");
    return 1;
  }
  if (!["status", "up", "down"].includes(command ?? "")) {
    console.error("Usage: db-migrate.ts status | up | down --yes [--destroy-data]");
    return 1;
  }
  if (command === "down" && !flags.includes("--yes")) {
    console.error("Rollback drops tables. Re-run with --yes after taking a backup.");
    return 1;
  }

  const db = postgresClient(url, { max: 1 });
  try {
    const migrations = loadMigrations();
    if (command === "up") {
      const ran = await migrateUp(db, migrations);
      console.log(ran.length ? `Applied: ${ran.join(", ")}` : "Already up to date.");
    } else if (command === "down") {
      const rolledBack = await migrateDown(db, migrations, { destroyData: flags.includes("--destroy-data") });
      console.log(rolledBack ? `Rolled back: ${rolledBack}` : "Nothing to roll back.");
    } else {
      for (const m of await migrationStatus(db, migrations)) {
        const state = m.changed ? "CHANGED SINCE APPLIED" : m.applied ? "applied" : "pending";
        console.log(`${String(m.version).padStart(4, "0")} ${m.name}: ${state}`);
      }
    }
    return 0;
  } finally {
    await db.close();
  }
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : "Migration failed.");
    process.exit(1);
  }
);
