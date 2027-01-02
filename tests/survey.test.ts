import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleSurveyAggregates, handleSurveySubmit, handleSurveyWithdraw, surveyRawAccessDenied } from "@/lib/survey/http";
import { approvedRecords, setReviewState } from "@/lib/survey/store";
import type { SqlClient } from "@/lib/payments/sql";
import { createDatabase } from "./support/payments";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const env = {
  NEXT_PUBLIC_ENABLE_SALARY_SURVEY: "true",
  SURVEY_TOKEN_SECRET: "survey-token-secret-of-at-least-32-chars",
};

const contribution = {
  consent: true,
  annualFixedPay: 1_200_000,
  annualVariablePay: 100_000,
  yearsExperience: 6,
  industry: "it-software",
  role: "engineering",
  region: "south",
  workArrangement: "hybrid",
  lastHikePercent: 8,
};

let pglite: PGlite;
let db: SqlClient;

beforeEach(async () => {
  ({ pglite, db } = await createDatabase());
});

afterEach(async () => {
  await pglite.close();
});

function post(path: string, body: unknown, origin = "http://127.0.0.1:3133") {
  return new Request(`http://127.0.0.1:3133${path}`, {
    method: "POST",
    headers: { host: "127.0.0.1:3133", origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("anonymous survey", () => {
  it("stays closed when the flag is off", async () => {
    const response = await handleSurveySubmit(post("/api/survey", contribution), {
      env: { ...env, NEXT_PUBLIC_ENABLE_SALARY_SURVEY: "false" },
      db,
    });
    expect(response.status).toBe(503);
  });

  it("stores bands only and returns a withdrawal code", async () => {
    const response = await handleSurveySubmit(post("/api/survey", contribution), { env, db });
    expect(response.status).toBe(201);
    const body = (await response.json()) as { withdrawalToken: string; stored: string };
    expect(body.stored).toBe("bands-only");
    const rows = await db.query<Record<string, unknown>>("SELECT * FROM survey_contributions");
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows[0])).not.toContain("1200000");
    expect(rows[0].salary_band).toBe("10L-15L");
    expect(rows[0].review_state).toBe("pending");
    expect(await approvedRecords(db, new Date())).toEqual([]);

    const withdrawn = await handleSurveyWithdraw(post("/api/survey/withdraw", { withdrawalToken: body.withdrawalToken }), {
      env,
      db,
    });
    expect(withdrawn.status).toBe(200);
    expect(await db.query("SELECT id FROM survey_contributions")).toEqual([]);
  });

  it("rejects a missing consent, a foreign origin and an identifying field", async () => {
    expect((await handleSurveySubmit(post("/api/survey", { ...contribution, consent: false }), { env, db })).status).toBe(400);
    expect((await handleSurveySubmit(post("/api/survey", contribution, "https://evil.example"), { env, db })).status).toBe(403);
    expect((await handleSurveySubmit(post("/api/survey", { ...contribution, employer: "Acme" }), { env, db })).status).toBe(400);
  });

  it("rejects a duplicate nonce and never returns raw rows from the public aggregate route", async () => {
    const nonce = "a".repeat(32);
    const first = await handleSurveySubmit(post("/api/survey", { ...contribution, submissionNonce: nonce }), { env, db });
    expect(first.status).toBe(201);
    const second = await handleSurveySubmit(post("/api/survey", { ...contribution, submissionNonce: nonce }), { env, db });
    expect(second.status).toBe(409);
    const [row] = await db.query<{ id: string }>("SELECT id FROM survey_contributions");
    await setReviewState(db, row.id, "approved");
    const aggregates = await handleSurveyAggregates(new Request("http://127.0.0.1:3133/api/survey/aggregates?dimension=salaryBand"), {
      env,
      db,
    });
    const body = await aggregates.json();
    expect(JSON.stringify(body)).not.toContain(row.id);
    expect(JSON.stringify(body)).not.toContain("withdrawal");
    expect(surveyRawAccessDenied().status).toBe(404);
  });

  it("quarantines an implausible early-career high band", async () => {
    const response = await handleSurveySubmit(
      post("/api/survey", { ...contribution, yearsExperience: 1, annualFixedPay: 7_000_000, annualVariablePay: 0 }),
      { env, db }
    );
    expect(response.status).toBe(201);
    const [row] = await db.query<{ review_state: string }>("SELECT review_state FROM survey_contributions");
    expect(row.review_state).toBe("quarantined");
  });
});
