/**
 * Playwright webServer: migrated PGlite on the wire, then production Next on 3133
 * with the loopback-only test payment provider.
 */

import { spawn } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { loadMigrations, migrateUp } from "../lib/payments/migrations.ts";
import { pgliteClient } from "../lib/payments/sql.ts";
import { servePglite } from "../tests/support/pglite-server.ts";

const port = process.env.E2E_PORT ?? "3133";

const pglite = await PGlite.create();
await migrateUp(pgliteClient(pglite), loadMigrations());
const wire = await servePglite(pglite);

const env = {
  ...process.env,
  DATABASE_URL: wire.url,
  NEXT_PUBLIC_ENABLE_PAID_REPORTS: "true",
  PAYMENTS_PROVIDER: "test",
  PAYMENTS_TEST_WEBHOOK_SECRET: "e2e-simulator-webhook-secret-0123456789ab",
  REPORT_TOKEN_SECRET: "e2e-token-secret-of-at-least-32-characters",
  PAYMENTS_LOCAL_E2E: "true",
  NODE_ENV: "production",
};

const child = spawn(`npx next start -p ${port}`, {
  env,
  stdio: "inherit",
  shell: true,
  cwd: process.cwd(),
});

async function shutdown(code) {
  child.kill("SIGTERM");
  await wire.close();
  await pglite.close();
  process.exit(code ?? 0);
}

child.on("exit", (code) => void shutdown(code ?? 1));
process.on("SIGTERM", () => void shutdown(0));
process.on("SIGINT", () => void shutdown(0));