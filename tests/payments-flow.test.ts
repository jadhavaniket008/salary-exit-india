/** The purchase flow through the request handlers, against real migrations on PGlite. */

import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_GENERATIONS_PER_ORDER } from "@/lib/payments/fulfilment";
import { BODY_LIMITS, type PaymentsDeps } from "@/lib/payments/http";
import { cancelOrder } from "@/lib/payments/orders";
import { renderPlainTestPdf } from "@/lib/payments/renderer";
import { createRazorpayProvider } from "@/lib/payments/razorpay";
import type { SqlClient } from "@/lib/payments/sql";
import type { PaymentProvider, ProviderPayment } from "@/lib/payments/types";
import {
  client,
  count,
  createDatabase,
  env,
  razorpayEnv,
  salaryBody,
  sign,
} from "./support/payments";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

let pglite: PGlite;
let db: SqlClient;
let clock: Date;
let deps: PaymentsDeps;
let api: ReturnType<typeof client>;

beforeEach(async () => {
  ({ pglite, db } = await createDatabase());
  clock = new Date("2026-12-31T10:00:00Z");
  deps = { env, db, renderer: null, now: () => clock };
  api = client(deps);
});

afterEach(async () => {
  await pglite.close();
});

async function newOrder(productId = "salary-report", using = api) {
  const reply = await using.order({ productId });
  expect(reply.status).toBe(201);
  return reply.body;
}

async function paidOrder(productId = "salary-report") {
  const order = await newOrder(productId);
  expect((await api.simulate(order, "success")).body.outcome).toBe("applied");
  return order;
}

async function download(order: { orderId: string; accessKey: string }, body: unknown = salaryBody) {
  const issued = await api.token(order);
  expect(issued.status).toBe(200);
  return api.report(issued.body.token!, body);
}

describe("purchase with the local simulator", () => {
  it("goes from order through failure, retry, download and refund", async () => {
    const order = await newOrder();
    expect(order).toMatchObject({ amountPaise: 9900, status: "created" });
    expect(order.orderId).toMatch(/^se_[0-9a-f]{32}$/);
    expect((await api.status(order)).body).toMatchObject({ status: "created", entitled: false });
    expect((await api.token(order)).status).toBe(403);

    expect((await api.simulate(order, "failure")).body.outcome).toBe("applied");
    expect((await api.status(order)).body).toMatchObject({ status: "failed", entitled: false });

    expect((await api.simulate(order, "success")).body.outcome).toBe("applied");
    expect((await api.status(order)).body).toMatchObject({ status: "paid", entitled: true, generationsUsed: 0 });

    const issued = await api.token(order);
    const report = await api.report(issued.body.token!, salaryBody);
    expect(report.status).toBe(200);
    expect(report.headers.get("content-type")).toBe("application/pdf");
    expect(report.headers.get("content-disposition")).toMatch(/attachment; filename="salaryexit-[a-z-]+\.pdf"/);
    expect(report.headers.get("cache-control")).toBe("no-store");
    expect(Buffer.from(await report.arrayBuffer()).subarray(0, 4).toString()).toBe("%PDF");
    expect((await api.status(order)).body.generationsUsed).toBe(1);

    expect((await api.simulate(order, "refund")).body.outcome).toBe("applied");
    expect((await api.status(order)).body).toMatchObject({ status: "refunded", entitled: false });
    expect((await api.token(order)).status).toBe(403);
    // A token issued before the refund no longer works.
    expect((await api.report(issued.body.token!, salaryBody)).status).toBe(403);
    // A later success cannot bring access back.
    await api.simulate(order, "success");
    expect((await api.status(order)).body).toMatchObject({ status: "refunded", entitled: false });
  });

  it("renders every product and stores none of the figures", async () => {
    const offers = { kind: "offer", regime: "new", offers: [{ label: "Offer A", annualCtc: 1_234_567 }, { label: "Offer B", annualCtc: 2_345_678 }] };
    const payslip = { kind: "payslip", payPeriodLabel: "December 2026", earnings: [{ label: "Basic", amount: 76_543 }], deductions: [], netPayOnSlip: 76_543 };
    const negotiation = {
      kind: "negotiation",
      input: {
        currentCtc: 1_111_111, currentVariablePercent: 10, proposedCtc: 1_333_333, proposedVariablePercent: 10,
        desiredCtc: 1_555_555, targetMonthlyTakeHome: null, joiningBonus: 0, relocationExpenses: 0,
        competingOfferCtc: null, regime: "new", pfMode: "statutory-ceiling", basicSharePercent: 40,
        professionalTax: 2500, variablePayoutPercent: 100,
      },
    };
    for (const [productId, body] of [
      ["salary-report", payslip],
      ["offer-report", offers],
      ["negotiation-pack", negotiation],
    ] as const) {
      const order = await paidOrder(productId);
      const issued = await api.token(order);
      const report = await api.report(issued.body.token!, body);
      expect(report.status, productId).toBe(200);
      expect(Buffer.from(await report.arrayBuffer()).subarray(0, 4).toString()).toBe("%PDF");

      const everything: unknown[] = [];
      const tables = await db.query<{ t: string }>("SELECT tablename AS t FROM pg_tables WHERE schemaname = 'public'");
      for (const { t } of tables) everything.push(await db.query(`SELECT * FROM ${t}`));
      const stored = JSON.stringify(everything);
      expect(stored).not.toMatch(/1234567|2345678|76543|1111111|1333333|1555555/);
      expect(stored).not.toContain(order.accessKey);
      expect(stored).not.toContain(issued.body.token);
    }
  });

  it("rejects bad inputs without using up a generation", async () => {
    const order = await paidOrder();
    for (const body of [{}, { kind: "salary", regime: "new" }, { ...salaryBody, annualCtc: "1800000" }, { ...salaryBody, annualCtc: -1 }, { ...salaryBody, regime: "other" }, { kind: "offer" }]) {
      const response = await download(order, body);
      expect(response.status, JSON.stringify(body)).toBe(400);
    }
    expect((await download(order, "{")).status).toBe(400);
    expect((await download(order, "x".repeat(BODY_LIMITS.report + 1))).status).toBe(413);
    expect(await count(db, "report_fulfilments")).toBe(0);
  });

  it("limits one purchase, even for simultaneous requests", async () => {
    const order = await paidOrder();
    const issued = await api.token(order);
    const statuses = await Promise.all(
      Array.from({ length: MAX_GENERATIONS_PER_ORDER + 3 }, async () => (await api.report(issued.body.token!, salaryBody)).status)
    );
    expect(statuses.filter((s) => s === 200)).toHaveLength(MAX_GENERATIONS_PER_ORDER);
    expect(statuses.filter((s) => s === 409)).toHaveLength(3);
  });

  it("does not charge a generation when rendering fails", async () => {
    const order = await paidOrder();
    let fail = true;
    deps.renderer = async (report) => {
      if (fail) throw new Error("renderer down");
      return renderPlainTestPdf(report);
    };
    expect((await download(order)).status).toBe(500);
    expect((await api.status(order)).body).toMatchObject({ entitled: true, generationsUsed: 0 });
    fail = false;
    expect((await download(order)).status).toBe(200);
    expect(await count(db, "report_fulfilments", "status = 'failed'")).toBe(1);
  });

  it("expires download tokens", async () => {
    const order = await paidOrder();
    const issued = await api.token(order);
    clock = new Date(issued.body.expiresAt!);
    expect((await api.report(issued.body.token!, salaryBody)).status).toBe(403);
    expect((await api.report("not.a-token", salaryBody)).status).toBe(403);
  });

  it("gives the same answer for an unknown order and a wrong key", async () => {
    const order = await paidOrder();
    const wrong = await api.status({ orderId: order.orderId, accessKey: "guess" });
    const unknown = await api.status({ orderId: `se_${"0".repeat(32)}`, accessKey: order.accessKey });
    expect(wrong.status).toBe(404);
    expect(wrong.body).toEqual(unknown.body);
    expect((await api.token({ orderId: order.orderId, accessKey: "guess" })).status).toBe(403);
  });

  it("serves existing buyers after sales are switched off", async () => {
    const order = await paidOrder();
    deps.env = { ...env, NEXT_PUBLIC_ENABLE_PAID_REPORTS: "false" };
    expect((await api.order({ productId: "salary-report" })).status).toBe(503);
    expect((await api.status(order)).body.entitled).toBe(true);
    expect((await download(order)).status).toBe(200);
  });
});

describe("test purchases cannot be completed in production", () => {
  it("refuses every step, with a working database and every switch set", async () => {
    const order = await newOrder();
    deps.env = { ...env, VERCEL_ENV: "production", NODE_ENV: "production", PAYMENTS_LOCAL_E2E: "true", PAYMENTS_ALLOW_TEST_CHECKOUT: "true" };
    expect((await api.order({ productId: "salary-report" })).status).toBe(503);
    expect((await api.simulate(order, "success")).status).toBe(404);

    const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_x", order_id: order.providerOrderId, amount: 9900, currency: "INR" } } } });
    expect((await api.webhook(body, "evt_prod", sign(body, env.PAYMENTS_TEST_WEBHOOK_SECRET))).status).toBe(503);
    expect((await api.token(order)).status).toBe(503);
    expect(await count(db, "entitlements")).toBe(0);
    expect(await count(db, "orders")).toBe(1);
  });

  it("refuses the production host on a local production build", async () => {
    deps.env = { ...env, NODE_ENV: "production", PAYMENTS_LOCAL_E2E: "true" };
    expect((await api.order({ productId: "salary-report" }, { base: "https://www.salaryexit.in" })).status).toBe(503);
    expect((await api.order({ productId: "salary-report" }, { headers: { "x-forwarded-host": "salaryexit.in" } })).status).toBe(503);
    expect((await api.order({ productId: "salary-report" })).status).toBe(201);
  });

  it("a test order cannot be redeemed once the site runs live keys", async () => {
    const order = await paidOrder();
    deps.env = { ...razorpayEnv, RAZORPAY_KEY_ID: "rzp_live_unit", PAYMENTS_LIVE_MODE_ENABLED: "true", VERCEL_ENV: "production" };
    deps.renderer = renderPlainTestPdf;
    expect((await api.status(order)).status).toBe(404);
    expect((await api.token(order)).status).toBe(403);
  });

  it("real money is never taken without the real renderer", async () => {
    deps.env = razorpayEnv;
    expect((await api.order({ productId: "salary-report" })).status).toBe(503);
    expect(await count(db, "orders")).toBe(0);
  });
});

describe("order creation", () => {
  it("prices on the server and ignores any client amount", async () => {
    const reply = await api.order({ productId: "offer-report", amount: 1, amountPaise: 1, price: 0 });
    expect(reply.body.amountPaise).toBe(14_900);
    const [row] = await db.query<{ amount_paise: number }>("SELECT amount_paise FROM orders");
    expect(row.amount_paise).toBe(14_900);
  });

  it("rejects unknown products and bad requests", async () => {
    for (const productId of ["personalised-review", "recruiter-monthly", "toString", "__proto__", 99, undefined]) {
      expect((await api.order({ productId })).status, String(productId)).toBe(400);
    }
    expect((await api.order("{")).status).toBe(400);
    expect((await api.order("[]")).status).toBe(400);
    clock = new Date(clock.getTime() + 3_600_000);
    expect((await api.order({ productId: "salary-report", idempotencyKey: "short" })).status).toBe(400);
    expect((await api.order("x".repeat(BODY_LIMITS.order + 1))).status).toBe(413);
    expect(await count(db, "orders")).toBe(0);
  });

  it("returns one order for a repeated or double-clicked idempotency key", async () => {
    const idempotencyKey = "double-click-key-0123456789-abcdefgh";
    const [a, b] = await Promise.all([
      api.order({ productId: "salary-report", idempotencyKey }),
      api.order({ productId: "salary-report", idempotencyKey }),
    ]);
    const again = await api.order({ productId: "salary-report", idempotencyKey });
    expect(new Set([a.body.orderId, b.body.orderId, again.body.orderId]).size).toBe(1);
    expect(again.status).toBe(200);
    expect(again.body.accessKey).toBe(a.body.accessKey);
    expect(await count(db, "orders")).toBe(1);
    expect((await api.order({ productId: "offer-report", idempotencyKey })).status).toBe(409);
  });

  it("rate limits each client and reports when to retry", async () => {
    for (let i = 0; i < 10; i++) expect((await api.order({ productId: "salary-report" })).status).toBe(201);
    const blocked = await api.order({ productId: "salary-report" });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await api.order({ productId: "salary-report" }, { headers: { "x-real-ip": "203.0.113.7" } })).status).toBe(201);
    clock = new Date(clock.getTime() + 10 * 60_000);
    expect((await api.order({ productId: "salary-report" })).status).toBe(201);
    const buckets = await db.query<{ bucket: string }>("SELECT bucket FROM rate_limits");
    expect(JSON.stringify(buckets)).not.toContain("203.0.113.7");
  });

  it("reports a provider failure as not created", async () => {
    deps.env = razorpayEnv;
    deps.renderer = renderPlainTestPdf;
    deps.createProvider = () =>
      createRazorpayProvider({ keyId: "rzp_test_unit", keySecret: "s", webhookSecret: "w" }, async () => new Response("{}", { status: 401 }));
    expect((await api.order({ productId: "salary-report" })).status).toBe(502);
    expect(await count(db, "orders")).toBe(0);
  });
});

function razorpayEvent(
  event: string,
  providerOrderId: string,
  { paymentId = "pay_1", amount = 9900, currency = "INR", refund }: { paymentId?: string; amount?: number; currency?: string; refund?: { id: string; amount: number } } = {}
) {
  return JSON.stringify({
    event,
    payload: {
      payment: { entity: { id: paymentId, order_id: providerOrderId, amount, currency, captured: true } },
      ...(refund ? { refund: { entity: { ...refund, payment_id: paymentId } } } : {}),
    },
  });
}

describe("webhooks", () => {
  let order: Awaited<ReturnType<typeof newOrder>>;
  const deliver = async (body: string, eventId: string) =>
    (await api.webhook(body, eventId, sign(body, env.PAYMENTS_TEST_WEBHOOK_SECRET))).body.outcome;
  const captured = (options?: Parameters<typeof razorpayEvent>[2]) =>
    razorpayEvent("payment.captured", order.providerOrderId, options);
  const refunded = (amount: number, id = "rfnd_1", paymentId = "pay_1") =>
    razorpayEvent("refund.processed", order.providerOrderId, { paymentId, refund: { id, amount } });

  beforeEach(async () => {
    order = await newOrder();
  });

  it("rejects bad signatures, missing ids, malformed and oversized bodies", async () => {
    const body = captured();
    const secret = env.PAYMENTS_TEST_WEBHOOK_SECRET;
    expect((await api.webhook(body, "evt_1", sign(body, "not-the-secret"))).status).toBe(401);
    expect((await api.webhook(`${body} `, "evt_1", sign(body, secret))).status).toBe(401);
    expect((await api.webhook(body, null, sign(body, secret))).status).toBe(400);
    expect((await api.webhook("not json", "evt_1", sign("not json", secret))).status).toBe(400);
    const huge = "x".repeat(BODY_LIMITS.webhook + 1);
    expect((await api.webhook(huge, "evt_1", sign(huge, secret))).status).toBe(413);
    expect(await count(db, "webhook_events")).toBe(0);
    expect((await api.status(order)).body.status).toBe("created");
  });

  it("applies simultaneous deliveries of one event exactly once", async () => {
    const body = captured();
    const outcomes = await Promise.all(Array.from({ length: 6 }, () => deliver(body, "evt_1")));
    expect(outcomes.sort()).toEqual(["applied", "duplicate", "duplicate", "duplicate", "duplicate", "duplicate"]);
    expect(await count(db, "transactions")).toBe(1);
    expect(await count(db, "entitlements")).toBe(1);
    expect(await count(db, "audit_log", "action = 'payment.verified'")).toBe(1);
  });

  it("changes nothing when the same payment arrives under new event ids", async () => {
    const outcomes = await Promise.all([
      deliver(captured(), "evt_1"),
      deliver(razorpayEvent("order.paid", order.providerOrderId), "evt_2"),
    ]);
    expect(outcomes.sort()).toEqual(["applied", "no-change"]);
    expect(await count(db, "transactions")).toBe(1);
  });

  it("keeps a second payment on one order to be refunded, without affecting access", async () => {
    expect(await deliver(captured(), "evt_1")).toBe("applied");
    expect(await deliver(captured({ paymentId: "pay_2" }), "evt_2")).toBe("duplicate-payment");
    expect(await count(db, "transactions", "is_duplicate")).toBe(1);
    expect(await count(db, "entitlements")).toBe(1);

    expect(await deliver(refunded(9900, "rfnd_dup", "pay_2"), "evt_3")).toBe("applied");
    expect((await api.status(order)).body).toMatchObject({ status: "paid", entitled: true });
    expect(await deliver(refunded(9900), "evt_4")).toBe("applied");
    expect((await api.status(order)).body).toMatchObject({ status: "refunded", entitled: false });
  });

  it("ends access on a partial refund and reaches refunded when the rest follows", async () => {
    await deliver(captured(), "evt_1");
    await deliver(refunded(4000), "evt_2");
    expect((await api.status(order)).body).toMatchObject({ status: "partially_refunded", entitled: false });
    // The same refund again, under a new event id, is not counted twice.
    expect(await deliver(refunded(4000), "evt_3")).toBe("no-change");
    expect((await api.status(order)).body.status).toBe("partially_refunded");
    await deliver(refunded(5900, "rfnd_2"), "evt_4");
    expect((await api.status(order)).body.status).toBe("refunded");
  });

  it("stays refunded when the refund arrives before the capture", async () => {
    await deliver(refunded(9900), "evt_1");
    await deliver(captured(), "evt_2");
    expect((await api.status(order)).body).toMatchObject({ status: "refunded", entitled: false });
    expect(await count(db, "entitlements")).toBe(0);
  });

  it("flags money taken for a cancelled order", async () => {
    await cancelOrder({ db, provider: "test", mode: "test", tokenSecret: env.REPORT_TOKEN_SECRET }, order.orderId, order.accessKey);
    expect(await deliver(captured(), "evt_1")).toBe("needs-review");
    expect((await api.status(order)).body).toMatchObject({ status: "cancelled", entitled: false });
  });

  it("refuses a wrong amount or currency and ignores unrelated events", async () => {
    expect(await deliver(captured({ amount: 100 }), "evt_1")).toBe("amount-mismatch");
    expect(await deliver(captured({ currency: "USD" }), "evt_2")).toBe("amount-mismatch");
    expect(await deliver(razorpayEvent("payment.captured", "order_unknown"), "evt_3")).toBe("unknown-order");
    expect(await deliver(razorpayEvent("payment.authorized", order.providerOrderId), "evt_4")).toBe("ignored");
    expect((await api.status(order)).body.status).toBe("created");
  });

  it("answers 500 and processes the redelivery when the database fails part way", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const real = deps.db!;
    deps.db = {
      ...real,
      transaction: (work) =>
        real.transaction(async (tx) => {
          await work(tx);
          throw new Error("connection lost before commit");
        }),
    };
    const body = captured();
    expect((await api.webhook(body, "evt_1", sign(body, env.PAYMENTS_TEST_WEBHOOK_SECRET))).status).toBe(500);
    expect(await count(db, "webhook_events")).toBe(0);
    expect(await count(db, "transactions")).toBe(0);
    deps.db = real;
    expect(await deliver(body, "evt_1")).toBe("applied");
    expect(JSON.stringify(logged.mock.calls)).not.toContain("pay_1");
    logged.mockRestore();
  });
});

describe("Razorpay checkout", () => {
  let payment: ProviderPayment;
  let provider: PaymentProvider;

  beforeEach(() => {
    const real = createRazorpayProvider({ keyId: razorpayEnv.RAZORPAY_KEY_ID, keySecret: razorpayEnv.RAZORPAY_KEY_SECRET, webhookSecret: razorpayEnv.RAZORPAY_WEBHOOK_SECRET });
    payment = { id: "pay_1", providerOrderId: "order_rzp_1", status: "captured", amountPaise: 9900, currency: "INR", amountRefundedPaise: 0 };
    provider = {
      ...real,
      createOrder: async () => ({ providerOrderId: "order_rzp_1" }),
      fetchPayment: async () => payment,
      listOrderPayments: async () => [payment],
    };
    deps.env = razorpayEnv;
    deps.renderer = renderPlainTestPdf;
    deps.createProvider = () => provider;
  });

  const signature = (orderId: string) => sign(`${orderId}|pay_1`, razorpayEnv.RAZORPAY_KEY_SECRET);

  it("grants access only for a signature over the server’s order id and a captured payment", async () => {
    const order = await newOrder();
    const input = { orderId: order.orderId, accessKey: order.accessKey, paymentId: "pay_1" };

    expect((await api.confirm({ ...input, signature: signature("order_someone_else") })).status).toBe(400);
    expect((await api.confirm({ ...input, accessKey: "guess", signature: signature("order_rzp_1") })).status).toBe(404);

    payment = { ...payment, status: "authorized" };
    expect((await api.confirm({ ...input, signature: signature("order_rzp_1") })).body.status).toBe("created");
    expect(await count(db, "entitlements")).toBe(0);

    payment = { ...payment, status: "captured" };
    expect((await api.confirm({ ...input, signature: signature("order_rzp_1") })).body.status).toBe("paid");
    const [row] = await db.query<{ verified_by: string }>("SELECT verified_by FROM orders");
    expect(row.verified_by).toBe("checkout-signature");
  });

  it("recovers a payment whose webhook never arrived, but not a refunded or short one", async () => {
    const order = await newOrder();
    expect((await api.status(order)).body).toMatchObject({ status: "created", keyId: "rzp_test_unit", providerOrderId: "order_rzp_1" });
    payment = { ...payment, amountRefundedPaise: 9900 };
    expect((await api.status(order, true)).body.status).toBe("created");
    payment = { ...payment, amountRefundedPaise: 0, amountPaise: 100 };
    expect((await api.status(order, true)).body.status).toBe("created");
    payment = { ...payment, amountPaise: 9900 };
    const recovered = await api.status(order, true);
    expect(recovered.body).toMatchObject({ status: "paid", entitled: true });
    expect(recovered.body.keyId).toBeUndefined();
  });

  it("has no simulator", async () => {
    const order = await newOrder();
    expect((await api.simulate(order, "success")).status).toBe(404);
  });
});

it("simulates only known outcomes, and only for the order's buyer", async () => {
  const order = await newOrder();
  expect((await api.simulate(order, "free-money")).status).toBe(400);
  expect((await api.simulate({ orderId: order.orderId, accessKey: "guess" }, "success")).status).toBe(404);
});
