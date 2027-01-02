/**
 * Persistence for anonymous survey bands. Server only.
 * Amounts are bucketed before this module is called.
 */

import { randomBytes } from "node:crypto";
import type { SurveyRecord } from "@/lib/financial/benchmarking/survey";
import { sha256Hex } from "@/lib/payments/signature";
import type { SqlExecutor } from "@/lib/payments/sql";

export const SURVEY_VERSION = "1";
export const RETENTION_MONTHS = Number(process.env.SURVEY_RETENTION_MONTHS ?? "24") || 24;

export type ReviewState = "pending" | "approved" | "quarantined" | "rejected";

export type StoredContribution = SurveyRecord & {
  id: string;
  reviewState: ReviewState;
  collectedMonth: string;
};

const newId = () => `sv_${randomBytes(16).toString("hex")}`;
const newToken = () => randomBytes(24).toString("hex");

export function monthStart(now: Date): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

export function expiryFrom(now: Date): Date {
  const expiry = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + RETENTION_MONTHS, 1));
  return expiry;
}

/** Early-career records in the top pay bands are held for review, not published. */
export function reviewStateFor(record: SurveyRecord): ReviewState {
  const highPay = record.salaryBand === "40L-60L" || record.salaryBand === "60L-plus";
  if (record.experienceBand === "0-1" && highPay) return "quarantined";
  if (record.experienceBand === "0-1" && record.hikeBand === "35-plus") return "quarantined";
  return "pending";
}

export async function purgeExpired(db: SqlExecutor, now: Date): Promise<void> {
  await db.query("DELETE FROM survey_contributions WHERE expires_at <= $1", [now]);
}

export async function insertContribution(
  db: SqlExecutor,
  record: SurveyRecord,
  now: Date,
  submissionNonce?: string
): Promise<{ id: string; withdrawalToken: string; reviewState: ReviewState; duplicate: boolean }> {
  await purgeExpired(db, now);
  const nonceHash = submissionNonce ? sha256Hex(submissionNonce) : null;
  if (nonceHash) {
    const existing = await db.query<{ id: string }>(
      "SELECT id FROM survey_contributions WHERE submission_nonce_hash = $1 AND expires_at > $2",
      [nonceHash, now]
    );
    if (existing.length > 0) {
      return { id: existing[0].id, withdrawalToken: "", reviewState: "pending", duplicate: true };
    }
  }
  const id = newId();
  const withdrawalToken = newToken();
  const reviewState = reviewStateFor(record);
  await db.query(
    `INSERT INTO survey_contributions (
      id, survey_version, consent_version, salary_band, variable_share_band, experience_band,
      industry, role, region, work_arrangement, hike_band, collected_month, expires_at,
      withdrawal_token_hash, review_state, created_at, fixed_pay_band, variable_pay_band, city,
      age_band, job_switch_hike_band, submission_quarter, submission_nonce_hash
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::date, $13, $14, $15, $16,
      $17, $18, $19, $20, $21, $22, $23
    )`,
    [
      id,
      SURVEY_VERSION,
      record.consentVersion,
      record.salaryBand,
      record.variableShareBand,
      record.experienceBand,
      record.industry,
      record.role,
      record.region,
      record.workArrangement,
      record.hikeBand,
      monthStart(now),
      expiryFrom(now),
      sha256Hex(withdrawalToken),
      reviewState,
      now,
      record.fixedPayBand,
      record.variablePayBand,
      record.city,
      record.ageBand,
      record.jobSwitchHikeBand,
      record.submissionQuarter,
      nonceHash,
    ]
  );
  return { id, withdrawalToken, reviewState, duplicate: false };
}

export async function withdrawContribution(db: SqlExecutor, token: string, now: Date): Promise<boolean> {
  if (!/^[0-9a-f]{48}$/.test(token)) return false;
  const rows = await db.query<{ id: string }>(
    "DELETE FROM survey_contributions WHERE withdrawal_token_hash = $1 AND expires_at > $2 RETURNING id",
    [sha256Hex(token), now]
  );
  return rows.length === 1;
}

export async function approvedRecords(db: SqlExecutor, now: Date): Promise<SurveyRecord[]> {
  const rows = await db.query<{
    consent_version: string;
    salary_band: SurveyRecord["salaryBand"];
    fixed_pay_band: SurveyRecord["fixedPayBand"];
    variable_pay_band: SurveyRecord["variablePayBand"];
    variable_share_band: SurveyRecord["variableShareBand"];
    experience_band: SurveyRecord["experienceBand"];
    industry: SurveyRecord["industry"];
    role: SurveyRecord["role"];
    region: SurveyRecord["region"];
    city: SurveyRecord["city"];
    work_arrangement: SurveyRecord["workArrangement"];
    age_band: SurveyRecord["ageBand"];
    hike_band: SurveyRecord["hikeBand"];
    job_switch_hike_band: SurveyRecord["jobSwitchHikeBand"];
    submission_quarter: string;
  }>(
    `SELECT consent_version, salary_band, fixed_pay_band, variable_pay_band, variable_share_band, experience_band,
            industry, role, region, city, work_arrangement, age_band, hike_band, job_switch_hike_band, submission_quarter
       FROM survey_contributions
      WHERE review_state = 'approved' AND expires_at > $1`,
    [now]
  );
  return rows.map((row) => ({
    consentVersion: row.consent_version as SurveyRecord["consentVersion"],
    salaryBand: row.salary_band,
    fixedPayBand: row.fixed_pay_band,
    variablePayBand: row.variable_pay_band,
    variableShareBand: row.variable_share_band,
    experienceBand: row.experience_band,
    industry: row.industry,
    role: row.role,
    region: row.region,
    city: row.city,
    workArrangement: row.work_arrangement,
    ageBand: row.age_band,
    hikeBand: row.hike_band,
    jobSwitchHikeBand: row.job_switch_hike_band,
    submissionQuarter: row.submission_quarter,
  }));
}

export async function setReviewState(db: SqlExecutor, id: string, state: ReviewState): Promise<boolean> {
  const rows = await db.query<{ id: string }>(
    "UPDATE survey_contributions SET review_state = $2 WHERE id = $1 RETURNING id",
    [id, state]
  );
  return rows.length === 1;
}

export async function withdrawById(db: SqlExecutor, id: string): Promise<boolean> {
  const rows = await db.query<{ id: string }>("DELETE FROM survey_contributions WHERE id = $1 RETURNING id", [id]);
  return rows.length === 1;
}

export async function pendingReview(db: SqlExecutor, now: Date): Promise<{ id: string; reviewState: ReviewState; salaryBand: string }[]> {
  return db.query(
    `SELECT id, review_state AS "reviewState", salary_band AS "salaryBand"
       FROM survey_contributions
      WHERE review_state IN ('pending', 'quarantined') AND expires_at > $1
      ORDER BY created_at`,
    [now]
  );
}

export async function quarantinedReview(db: SqlExecutor, now: Date): Promise<{ id: string; reviewState: ReviewState; salaryBand: string; experienceBand: string }[]> {
  return db.query(
    `SELECT id, review_state AS "reviewState", salary_band AS "salaryBand", experience_band AS "experienceBand"
       FROM survey_contributions
      WHERE review_state = 'quarantined' AND expires_at > $1
      ORDER BY created_at`,
    [now]
  );
}
