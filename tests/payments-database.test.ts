/**
 * Migrations, schema guarantees, reconciliation, and the real `postgres` driver
 * behind DATABASE_URL (served by PGlite over the wire protocol).
 */

import { PGlite } from "@electric-sql/pglite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as tokenRoute } from "@/app/api/payments/download-token/route";
import { POST as orderRoute } from "@/app/api/payments/order/route";
import { POST as reportRoute } from "@/app/api/payments/report/route";
import { POST as statusRoute } from "@/app/api/payments/status/route";
import { POST as simulateRoute } from "@/app/api/payments/test/simulate/route";
import { POST as webhookRoute } from "@/app/api/payments/webhook/route";
import { loadMigrations, migrateDown, migrateUp, migrationStatus } from "@/lib/payments/migrations";
import { PRODUCTS } from "@/lib/payments/products";
import { reconcile } from "@/lib/payments/reconcile";
import { pgliteClient, type SqlClient } from "@/lib/payments/sql";
import { getPaymentsDatabase } from "@/lib/payments/store";
import type { ProviderPayment } from "@/lib/payments/types";
import { REPORT_PRICES_INR } from "@/lib/reports/catalogue";
import { client, count, createDatabase, env, post, salaryBody, sign } from "./support/payments";
import { servePglite } from "./support/pglite-server";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

let open: PGlite | null = null;
afterEach(async () => {
  vi.unstubAllEnvs();
  await open?.close();
  open = null;
});

async function database(): Promise<SqlClient> {
  const created = await createDatabase();
  open = created.pglite;
  return created.db;
}

describe("migrations", () => {
  it("applies once, refuses to destroy orders, rolls back and reapplies", async () => {
    open = new PGlite();
    const db = pgliteClient(open);
    const migrations = loadMigrations();
    expect((await migrationStatus(db, migrations)).every((m) => !m.applied)).toBe(true);
    expect(await migrateUp(db, migrations)).toEqual(["payments", "survey", "survey_fields"]);
    expect(await migrateUp(db, migrations)).toEqual([]);
    expect((await migrationStatus(db, migrations))[0]).toMatchObject({ applied: true, changed: false });

    const edited = [{ ...migrations[0], checksum: "different" }];
    await expect(migrateUp(db, edited)).rejects.toThrow(/changed/);

    const deps = { env, db, renderer: null };
    expect((await client(deps).order({ productId: "salary-report" })).status).toBe(201);
    expect(await migrateDown(db, migrations)).toBe("survey_fields");
    expect(await migrateDown(db, migrations)).toBe("survey");
    await expect(migrateDown(db, migrations)).rejects.toThrow(/orders exist/);
    expect(await count(db, "orders")).toBe(1);

    expect(await migrateDown(db, migrations, { destroyData: true })).toBe("payments");
    const tables = await db.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    expect(tables).toEqual([{ tablename: "schema_migrations" }]);
    const functions = await db.query("SELECT 1 FROM pg_proc WHERE proname = 'audit_log_is_append_only'");
    expect(functions).toEqual([]);
    expect(await migrateDown(db, migrations)).toBeNull();
    expect(await migrateUp(db, migrations)).toEqual(["payments", "survey", "survey_fields"]);
  });
});

describe("schema", () => {
  it("holds the same catalogue prices as the code", async () => {
    const db = await database();
    const rows = await db.query<{ id: string; amount_paise: number; channel: string }>(
      "SELECT id, amount_paise, channel FROM products ORDER BY amount_paise"
    );
    expect(rows.map((r) => [r.id, r.amount_paise / 100, r.channel])).toEqual([
      ["salary-report", REPORT_PRICES_INR.salaryReport, "checkout"],
      ["offer-report", REPORT_PRICES_INR.offerReport, "checkout"],
      ["negotiation-pack", REPORT_PRICES_INR.negotiationPack, "checkout"],
      ["personalised-review", REPORT_PRICES_INR.personalisedReview, "external"],
      ["recruiter-monthly", REPORT_PRICES_INR.recruiterMonthly, "pilot"],
    ]);
    for (const row of rows.filter((r) => r.channel === "checkout")) {
      expect(Object.values(PRODUCTS).find((p) => p.id === row.id)?.amountPaise).toBe(row.amount_paise);
    }
  });

  it("keeps the audit log append-only and free of arbitrary data", async () => {
    const db = await database();
    await client({ env, db, renderer: null }).order({ productId: "salary-report" });
    expect(await count(db, "audit_log")).toBe(1);
    for (const statement of ["UPDATE audit_log SET action = 'x'", "DELETE FROM audit_log", "TRUNCATE audit_log"]) {
      await expect(db.exec(statement), statement).rejects.toThrow(/append-only/);
    }
    const insert = "INSERT INTO audit_log (occurred_at, actor, action, detail) VALUES (now(), 'system', 'x', $1::text::jsonb)";
    await expect(db.query(insert, [JSON.stringify({ salary: "1800000" })])).rejects.toThrow();
    await expect(db.query(insert, [JSON.stringify({ reference: "x".repeat(500) })])).rejects.toThrow();
    expect(await count(db, "audit_log")).toBe(1);
  });

  it("refuses live simulator orders and paid orders nobody verified", async () => {
    const db = await database();
    await client({ env, db, renderer: null }).order({ productId: "salary-report" });
    await expect(db.exec("UPDATE orders SET mode = 'live'")).rejects.toThrow();
    await expect(db.exec("UPDATE orders SET status = 'paid'")).rejects.toThrow();
  });
});

describe("the postgres driver through the real routes", () => {
  it("completes a purchase with simultaneous webhook deliveries", async () => {
    await database();
    const server = await servePglite(open!);
    try {
      for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
      vi.stubEnv("DATABASE_URL", server.url);

      const created = await orderRoute(post("order", { productId: "salary-report" }));
      expect(created.status).toBe(201);
      const { orderId, accessKey, providerOrderId } = (await created.json()) as Record<string, string>;

      const body = JSON.stringify({
        event: "payment.captured",
        payload: { payment: { entity: { id: "pay_1", order_id: providerOrderId, amount: 9900, currency: "INR" } } },
      });
      const headers = {
        "x-razorpay-signature": sign(body, env.PAYMENTS_TEST_WEBHOOK_SECRET),
        "x-razorpay-event-id": "evt_1",
      };
      const outcomes = await Promise.all(
        Array.from({ length: 5 }, async () => (await (await webhookRoute(post("webhook", body, { headers }))).json()) as { outcome: string })
      );
      expect(outcomes.map((o) => o.outcome).sort()).toEqual(["applied", "duplicate", "duplicate", "duplicate", "duplicate"]);

      const status = await statusRoute(post("status", { orderId, accessKey }));
      expect(await status.json()).toMatchObject({ status: "paid", entitled: true });

      const issued = await tokenRoute(post("download-token", { orderId, accessKey }));
      const { token } = (await issued.json()) as { token: string };
      const report = await reportRoute(post("report", salaryBody, { headers: { authorization: `Bearer ${token}` } }));
      expect(report.status).toBe(200);

      const refund = await simulateRoute(post("test/simulate", { orderId, accessKey, outcome: "refund" }));
      expect(await refund.json()).toMatchObject({ outcome: "applied" });

      const db = getPaymentsDatabase()!;
      expect(await count(db, "transactions")).toBe(1);
      const [audit] = await db.query<{ type: string }>("SELECT jsonb_typeof(detail) AS type FROM audit_log LIMIT 1");
      expect(audit.type).toBe("object");
      await db.close();
    } finally {
      await server.close();
    }
  });
});

describe("reconciliation", () => {
  it("reports each kind of difference and nothing when the records agree", async () => {
    const db = await database();
    const api = client({ env, db, renderer: null });
    const orders: { orderId: string; accessKey: string; providerOrderId: string }[] = [];
    for (let i = 0; i < 3; i++) orders.push((await api.order({ productId: "salary-report" })).body);
    const [paid, pending, doubled] = orders;
    await api.simulate(paid, "success");
    await api.simulate(doubled, "success");
    // Each simulated success has a new payment id, so this is money taken twice.
    expect((await api.simulate(doubled, "success")).body.outcome).toBe("duplicate-payment");

    const recorded = await db.query<{ provider_payment_id: string; order_id: string }>("SELECT provider_payment_id, order_id FROM transactions");
    const providerView = (): ProviderPayment[] =>
      recorded.map((row) => ({
        id: row.provider_payment_id,
        providerOrderId: orders.find((o) => o.orderId === row.order_id)!.providerOrderId,
        status: "captured",
        amountPaise: 9900,
        currency: "INR",
        amountRefundedPaise: 0,
      }));
    const run = (payments: ProviderPayment[]) =>
      reconcile(db, { provider: "test", mode: "test", payments, from: new Date(0), to: new Date(Date.now() + 60_000) });
    const kinds = async (payments: ProviderPayment[]) => (await run(payments)).mismatches.map((m) => m.kind).sort();

    expect(await kinds(providerView())).toEqual(["duplicate-payment-unrefunded"]);

    const view = providerView();
    const mine = view.find((p) => p.providerOrderId === paid.providerOrderId)!;
    mine.amountRefundedPaise = 500;
    mine.amountPaise = 9800;
    view.push({ ...mine, id: "pay_lost", providerOrderId: pending.providerOrderId, amountRefundedPaise: 0 });
    view.push({ ...mine, id: "pay_stranger", providerOrderId: "order_elsewhere", amountRefundedPaise: 0 });
    expect(await kinds(view)).toEqual(
      ["amount-mismatch", "captured-not-recorded", "duplicate-payment-unrefunded", "refund-mismatch", "unknown-order"].sort()
    );

    await db.exec("UPDATE entitlements SET revoked_at = now()");
    expect(await kinds(providerView())).toContain("paid-without-entitlement");
    expect(await kinds([])).toContain("missing-at-provider");
    expect(await count(db, "orders", "status = 'created'")).toBe(1);
  });
});
