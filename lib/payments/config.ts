/**
 * Fail-closed switch for payments. Server only, pure.
 *
 * Two purposes:
 * - "sell": create orders. Also needs NEXT_PUBLIC_ENABLE_PAID_REPORTS=true.
 * - "service": webhooks, status, refunds and downloads for existing orders, so
 *   turning sales off never strands a buyer.
 *
 * Test money (the simulator or Razorpay test keys) would hand out real reports
 * for free, so it is refused on production deployments and the production host.
 * Live keys are refused unless PAYMENTS_LIVE_MODE_ENABLED=true.
 */

import type { PaymentMode, ProviderName } from "./types";

export type PaymentsEnv = Record<string, string | undefined>;

export const MIN_SECRET_LENGTH = 32;

export const PRODUCTION_HOSTS = ["salaryexit.in", "www.salaryexit.in"] as const;

export type Deployment = "production" | "preview" | "local-production" | "development";

export type PaymentsConfig = {
  tokenSecret: string;
  webhookSecret: string;
} & (
  | { provider: "razorpay"; mode: PaymentMode; keyId: string; keySecret: string }
  | { provider: "test"; mode: "test" }
);

export type PaymentsGate =
  | { enabled: true; config: PaymentsConfig }
  /** `missing` is for server-side diagnosis; do not return it to callers. */
  | { enabled: false; missing: string[] };

export type GateOptions = {
  purpose: "sell" | "service";
  /** Every host the request claims (Host, X-Forwarded-Host, URL). */
  hosts: readonly string[];
};

export function getDeployment(env: PaymentsEnv): Deployment {
  const vercelEnv = env.VERCEL_ENV?.trim();
  if (vercelEnv === "preview") return "preview";
  if (vercelEnv && vercelEnv !== "development") return "production";
  // On Vercel without a recognised environment name: assume the worst.
  if (env.VERCEL && !vercelEnv) return "production";
  return env.NODE_ENV === "production" ? "local-production" : "development";
}

const hostname = (host: string) =>
  host
    .split(",")[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

export const isProductionHost = (host: string) => (PRODUCTION_HOSTS as readonly string[]).includes(hostname(host));
export const isLoopbackHost = (host: string) => LOOPBACK.has(hostname(host));

/** Why test money may not be used here; empty when it may. */
export function testModeBlockers(env: PaymentsEnv, provider: ProviderName, hosts: readonly string[]): string[] {
  const deployment = getDeployment(env);
  const blockers: string[] = [];
  const loopbackOnly = hosts.length > 0 && hosts.every(isLoopbackHost);
  if (deployment === "production") blockers.push("test payments are never allowed in production");
  if (hosts.some(isProductionHost)) blockers.push("test payments are never allowed on the production host");
  if (deployment === "local-production" && !(env.PAYMENTS_LOCAL_E2E === "true" && loopbackOnly)) {
    blockers.push("PAYMENTS_LOCAL_E2E (loopback only)");
  }
  if (deployment === "preview" && (provider === "test" || env.PAYMENTS_ALLOW_TEST_CHECKOUT !== "true")) {
    blockers.push(provider === "test" ? "the simulator never runs on Vercel" : "PAYMENTS_ALLOW_TEST_CHECKOUT");
  }
  if (provider === "test" && !loopbackOnly) blockers.push("the simulator answers on loopback hosts only");
  return blockers;
}

export function getPaymentsGate(env: PaymentsEnv, { purpose, hosts }: GateOptions): PaymentsGate {
  const read = (name: string) => env[name]?.trim() ?? "";
  const missing: string[] = [];

  if (purpose === "sell" && env.NEXT_PUBLIC_ENABLE_PAID_REPORTS !== "true") {
    missing.push("NEXT_PUBLIC_ENABLE_PAID_REPORTS");
  }
  const tokenSecret = read("REPORT_TOKEN_SECRET");
  if (tokenSecret.length < MIN_SECRET_LENGTH) missing.push("REPORT_TOKEN_SECRET");

  const providerName = read("PAYMENTS_PROVIDER") || "razorpay";
  let config: PaymentsConfig | null = null;

  if (providerName === "test") {
    const webhookSecret = read("PAYMENTS_TEST_WEBHOOK_SECRET");
    if (webhookSecret.length < MIN_SECRET_LENGTH) missing.push("PAYMENTS_TEST_WEBHOOK_SECRET");
    missing.push(...testModeBlockers(env, "test", hosts));
    config = { provider: "test", mode: "test", tokenSecret, webhookSecret };
  } else if (providerName === "razorpay") {
    const keyId = read("RAZORPAY_KEY_ID");
    const keySecret = read("RAZORPAY_KEY_SECRET");
    const webhookSecret = read("RAZORPAY_WEBHOOK_SECRET");
    if (!keySecret) missing.push("RAZORPAY_KEY_SECRET");
    if (!webhookSecret) missing.push("RAZORPAY_WEBHOOK_SECRET");

    let mode: PaymentMode = "test";
    if (keyId.startsWith("rzp_test_")) {
      missing.push(...testModeBlockers(env, "razorpay", hosts));
    } else if (keyId.startsWith("rzp_live_")) {
      mode = "live";
      const deployment = getDeployment(env);
      if (env.PAYMENTS_LIVE_MODE_ENABLED !== "true") missing.push("PAYMENTS_LIVE_MODE_ENABLED");
      if (deployment !== "production" && deployment !== "local-production") {
        missing.push("live keys are accepted in production only");
      }
    } else {
      missing.push("RAZORPAY_KEY_ID");
    }
    config = { provider: "razorpay", mode, keyId, keySecret, tokenSecret, webhookSecret };
  } else {
    missing.push("PAYMENTS_PROVIDER");
  }

  if (missing.length > 0 || !config) return { enabled: false, missing };
  return { enabled: true, config };
}
