/**
 * Gate, signatures, tokens and provider adapter. The purchase flow is in
 * payments-flow.test.ts and the schema in payments-database.test.ts.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as confirmRoute } from "@/app/api/payments/confirm/route";
import { POST as tokenRoute } from "@/app/api/payments/download-token/route";
import { POST as orderRoute } from "@/app/api/payments/order/route";
import { POST as reportRoute } from "@/app/api/payments/report/route";
import { POST as statusRoute } from "@/app/api/payments/status/route";
import { POST as simulateRoute } from "@/app/api/payments/test/simulate/route";
import { POST as webhookRoute } from "@/app/api/payments/webhook/route";
import { getDeployment, getPaymentsGate, type PaymentsEnv } from "@/lib/payments/config";
import { signDownloadToken, verifyDownloadToken } from "@/lib/payments/download-token";
import { createRazorpayProvider, parseRazorpayEvent } from "@/lib/payments/razorpay";
import { hmacSha256Hex, safeEqualHex } from "@/lib/payments/signature";
import { env, post, razorpayEnv } from "./support/payments";

afterEach(() => vi.unstubAllEnvs());

const routes = [orderRoute, webhookRoute, confirmRoute, statusRoute, tokenRoute, reportRoute];

describe("disabled by default", () => {
  it("every route refuses with 503 and the simulator is not there", async () => {
    for (const route of routes) {
      const response = await route(post("order", { productId: "salary-report" }));
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.json()).toMatchObject({ error: "payments_disabled" });
    }
    expect((await simulateRoute(post("test/simulate", {}))).status).toBe(404);
  });

  it("stays disabled with every payment value set but no database", async () => {
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    vi.stubEnv("DATABASE_URL", "");
    for (const route of routes) expect((await route(post("order", {}))).status).toBe(503);
  });
});

const loopback = ["127.0.0.1:3133"];
const enabled = (values: PaymentsEnv, hosts: string[] = loopback, purpose: "sell" | "service" = "sell") =>
  getPaymentsGate(values, { purpose, hosts }).enabled;

describe("configuration gate", () => {
  it("needs the sales flag and every secret", () => {
    for (const values of [env, razorpayEnv]) {
      expect(enabled(values)).toBe(true);
      for (const key of Object.keys(values)) {
        if (key === "PAYMENTS_PROVIDER") continue;
        expect(enabled({ ...values, [key]: "" }), key).toBe(false);
      }
    }
    expect(enabled({ ...env, REPORT_TOKEN_SECRET: "short" })).toBe(false);
    expect(enabled({ ...env, PAYMENTS_TEST_WEBHOOK_SECRET: "short" })).toBe(false);
    expect(enabled({ ...env, PAYMENTS_PROVIDER: "cash" })).toBe(false);
    expect(enabled({ ...razorpayEnv, RAZORPAY_KEY_ID: "key_without_prefix" })).toBe(false);
  });

  it("keeps serving existing orders when sales are switched off", () => {
    const off = { ...env, NEXT_PUBLIC_ENABLE_PAID_REPORTS: "false" };
    expect(enabled(off, loopback, "sell")).toBe(false);
    expect(enabled(off, loopback, "service")).toBe(true);
  });
});

describe("test purchases cannot happen in production", () => {
  // Every switch a mistaken configuration could set, all at once.
  const everything = { ...env, PAYMENTS_LOCAL_E2E: "true", PAYMENTS_ALLOW_TEST_CHECKOUT: "true", PAYMENTS_LIVE_MODE_ENABLED: "true" };
  const testKeys = { ...everything, ...razorpayEnv, PAYMENTS_PROVIDER: "razorpay" };

  const cases: [string, PaymentsEnv, string[]][] = [
    ["Vercel production", { VERCEL_ENV: "production", NODE_ENV: "production" }, loopback],
    ["Vercel without an environment name", { VERCEL: "1", NODE_ENV: "production" }, loopback],
    ["unrecognised Vercel environment", { VERCEL_ENV: "staging" }, loopback],
    ["production build, production host", { NODE_ENV: "production" }, ["www.salaryexit.in"]],
    ["production build, apex host behind a proxy", { NODE_ENV: "production" }, ["127.0.0.1", "salaryexit.in:443"]],
    ["production build, any public host", { NODE_ENV: "production" }, ["example.test"]],
    ["development server, production host", { NODE_ENV: "development" }, ["WWW.SalaryExit.in."]],
  ];

  it.each(cases)("%s", (_name, deployment, hosts) => {
    for (const values of [everything, testKeys]) {
      for (const purpose of ["sell", "service"] as const) {
        expect(enabled({ ...values, ...deployment }, hosts, purpose)).toBe(false);
      }
    }
  });

  it("a production build needs the explicit local e2e flag, on loopback", () => {
    const build = { ...env, NODE_ENV: "production" };
    expect(enabled(build)).toBe(false);
    expect(enabled({ ...build, PAYMENTS_LOCAL_E2E: "true" })).toBe(true);
    expect(enabled({ ...build, PAYMENTS_LOCAL_E2E: "true" }, ["192.168.1.10"])).toBe(false);
    expect(enabled({ ...build, PAYMENTS_LOCAL_E2E: "true" }, [])).toBe(false);
  });

  it("a preview sells nothing for test money by default", () => {
    const preview = { VERCEL_ENV: "preview", VERCEL: "1", NODE_ENV: "production" };
    const host = ["salaryexit-git-x.vercel.app"];
    // The simulator never runs on Vercel, whatever is set.
    expect(enabled({ ...everything, ...preview }, host)).toBe(false);
    expect(enabled({ ...everything, ...preview }, loopback)).toBe(false);
    expect(enabled({ ...razorpayEnv, ...preview }, host)).toBe(false);
    expect(enabled({ ...razorpayEnv, ...preview, PAYMENTS_ALLOW_TEST_CHECKOUT: "true" }, host)).toBe(true);
  });

  it("live keys need their own flag and a production deployment", () => {
    const live = { ...razorpayEnv, RAZORPAY_KEY_ID: "rzp_live_unit" };
    const production = { VERCEL_ENV: "production" };
    expect(enabled({ ...live, ...production }, ["www.salaryexit.in"])).toBe(false);
    expect(enabled({ ...live, ...production, PAYMENTS_LIVE_MODE_ENABLED: "true" }, ["www.salaryexit.in"])).toBe(true);
    expect(enabled({ ...live, PAYMENTS_LIVE_MODE_ENABLED: "true" })).toBe(false);
    expect(enabled({ ...live, VERCEL_ENV: "preview", PAYMENTS_LIVE_MODE_ENABLED: "true" })).toBe(false);
  });

  it("reads the deployment from the environment", () => {
    expect(getDeployment({ NODE_ENV: "test" })).toBe("development");
    expect(getDeployment({ NODE_ENV: "production" })).toBe("local-production");
    expect(getDeployment({ VERCEL_ENV: "preview" })).toBe("preview");
    expect(getDeployment({ VERCEL_ENV: "production" })).toBe("production");
  });
});

describe("signatures and download tokens", () => {
  it("matches a published HMAC-SHA256 vector and rejects malformed digests", () => {
    const digest = "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8";
    expect(hmacSha256Hex("The quick brown fox jumps over the lazy dog", "key")).toBe(digest);
    expect(safeEqualHex(digest, digest)).toBe(true);
    expect(safeEqualHex(digest, digest.slice(0, 62))).toBe(false);
    expect(safeEqualHex(digest, `${digest.slice(0, 63)}z`)).toBe(false);
    expect(safeEqualHex(digest, "")).toBe(false);
  });

  it("accepts a fresh token and rejects expired or tampered ones", () => {
    const secret = env.REPORT_TOKEN_SECRET;
    const claims = { orderId: "se_1", productId: "salary-report", mode: "test", expiresAt: 10_000 } as const;
    const token = signDownloadToken(claims, secret);
    expect(verifyDownloadToken(token, secret, 9_999)).toEqual({ ok: true, claims });
    expect(verifyDownloadToken(token, secret, 10_000)).toEqual({ ok: false, reason: "expired" });

    const [, signature] = token.split(".");
    const extended = Buffer.from(JSON.stringify({ ...claims, expiresAt: 99_999_999 })).toString("base64url");
    for (const bad of [`${extended}.${signature}`, `${token}0`, `${token}.x`, "", "abc"]) {
      expect(verifyDownloadToken(bad, secret, 1)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(verifyDownloadToken(token, "another-secret", 1)).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("Razorpay adapter", () => {
  const credentials = { keyId: "rzp_test_unit", keySecret: "s", webhookSecret: "w" };
  const input = { amountPaise: 9900, currency: "INR", receipt: "se_1" } as const;

  it("calls the Orders API with basic auth and checks the amount returned", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const reply = (amount: number) =>
      createRazorpayProvider(credentials, async (url, init) => {
        calls.push({ url: String(url), init });
        return Response.json({ id: "order_1", amount, currency: "INR" });
      });
    expect(await reply(9900).createOrder(input)).toEqual({ providerOrderId: "order_1" });
    expect(calls[0].url).toBe("https://api.razorpay.com/v1/orders");
    expect((calls[0].init?.headers as Record<string, string>).authorization).toBe(
      `Basic ${Buffer.from("rzp_test_unit:s").toString("base64")}`
    );
    await expect(reply(100).createOrder(input)).rejects.toThrow();
  });

  it("drops payer contact details from payments and pages through the list", async () => {
    const urls: string[] = [];
    const payment = (i: number) => ({
      id: `pay_${i}`,
      order_id: "order_1",
      status: "captured",
      currency: "INR",
      amount: 9900,
      email: "payer@example.test",
      contact: "+919999999999",
    });
    const provider = createRazorpayProvider(credentials, async (url) => {
      urls.push(String(url));
      const size = urls.length === 1 ? 100 : 1;
      return Response.json({ items: Array.from({ length: size }, (_, i) => payment(urls.length * 1000 + i)) });
    });
    const all = await provider.listPayments!(new Date(0), new Date(1_000_000));
    expect(all).toHaveLength(101);
    expect(urls[1]).toContain("skip=100");
    expect(JSON.stringify(all)).not.toMatch(/payer@|9999999999/);
  });

  it("reads payment and refund events and ignores auto-refunds of uncaptured money", () => {
    const body = (event: string, captured: boolean) =>
      JSON.stringify({
        event,
        payload: {
          payment: { entity: { id: "pay_1", order_id: "order_1", amount: 9900, currency: "INR", captured } },
          refund: { entity: { id: "rfnd_1", payment_id: "pay_1", amount: 100 } },
        },
      });
    expect(parseRazorpayEvent(body("order.paid", true))).toMatchObject({ type: "payment-succeeded", amountPaise: 9900 });
    expect(parseRazorpayEvent(body("refund.processed", true))).toMatchObject({ type: "refund-processed", amountPaise: 100 });
    expect(parseRazorpayEvent(body("refund.processed", false))).toMatchObject({ type: "ignored" });
    expect(parseRazorpayEvent(body("payment.authorized", false))).toMatchObject({ type: "ignored" });
    expect(parseRazorpayEvent("[]")).toBeNull();
    expect(parseRazorpayEvent("{")).toBeNull();
  });
});
