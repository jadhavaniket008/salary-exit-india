/**
 * Survey collection fails closed: the public flag, a database, both migrations
 * and a token secret must all be present. Unset means off.
 */

import { getPaymentsDatabase } from "@/lib/payments/store";
import type { SqlClient } from "@/lib/payments/sql";

export type SurveyEnv = Record<string, string | undefined>;

export type SurveyGate =
  | { enabled: false; reason: "flag-off" | "no-database" | "no-secret" }
  | { enabled: true; secret: string; db: SqlClient };

export function surveyFlagOn(env: SurveyEnv = process.env): boolean {
  return env.NEXT_PUBLIC_ENABLE_SALARY_SURVEY === "true";
}

export function getSurveyGate(env: SurveyEnv = process.env, db: SqlClient | null = getPaymentsDatabase(env)): SurveyGate {
  if (!surveyFlagOn(env)) return { enabled: false, reason: "flag-off" };
  if (!db) return { enabled: false, reason: "no-database" };
  const secret = env.SURVEY_TOKEN_SECRET?.trim() ?? "";
  if (secret.length < 32) return { enabled: false, reason: "no-secret" };
  return { enabled: true, secret, db };
}
