/**
 * The production database: Postgres at DATABASE_URL. Without it payments stay
 * disabled; there is no in-memory fallback.
 */

import type { PaymentsEnv } from "./config";
import { postgresClient, type SqlClient } from "./sql";

let cached: { url: string; client: SqlClient } | null = null;

export function getPaymentsDatabase(env: PaymentsEnv = process.env): SqlClient | null {
  const url = env.DATABASE_URL?.trim();
  if (!url || !/^postgres(ql)?:\/\//.test(url)) return null;
  // One small pool per server instance.
  if (cached?.url !== url) cached = { url, client: postgresClient(url) };
  return cached.client;
}
