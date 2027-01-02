/** Shared fixtures for the payment tests: a migrated PGlite database and request helpers. */

import { PGlite } from "@electric-sql/pglite";
import { createHmac } from "node:crypto";
import {
  handleConfirmRequest,
  handleDownloadTokenRequest,
  handleOrderRequest,
  handleReportRequest,
  handleSimulateRequest,
  handleStatusRequest,
  handleWebhookRequest,
  type PaymentsDeps,
} from "@/lib/payments/http";
import { loadMigrations, migrateUp } from "@/lib/payments/migrations";
import { pgliteClient, type SqlClient } from "@/lib/payments/sql";

export const env = {
  NEXT_PUBLIC_ENABLE_PAID_REPORTS: "true",
  PAYMENTS_PROVIDER: "test",
  PAYMENTS_TEST_WEBHOOK_SECRET: "unit-simulator-webhook-secret-0123456789",
  REPORT_TOKEN_SECRET: "unit-token-secret-of-at-least-32-characters",
};

export const razorpayEnv = {
  NEXT_PUBLIC_ENABLE_PAID_REPORTS: "true",
  RAZORPAY_KEY_ID: "rzp_test_unit",
  RAZORPAY_KEY_SECRET: "unit-key-secret",
  RAZORPAY_WEBHOOK_SECRET: "unit-webhook-secret",
  REPORT_TOKEN_SECRET: env.REPORT_TOKEN_SECRET,
};

/** Signatures computed independently of the code under test. */
export const sign = (message: string, secret: string) => createHmac("sha256", secret).update(message).digest("hex");

let template: Promise<Blob | File> | null = null;

/** A fresh migrated database. The first call migrates; later ones clone it. */
export async function createDatabase(): Promise<{ pglite: PGlite; db: SqlClient }> {
  template ??= (async () => {
    const source = new PGlite();
    await migrateUp(pgliteClient(source), loadMigrations());
    const dump = await source.dumpDataDir("none");
    await source.close();
    return dump;
  })();
  const pglite = await PGlite.create({ loadDataDir: await template });
  return { pglite, db: pgliteClient(pglite) };
}

export const BASE = "http://127.0.0.1:3133";

export type RequestOptions = { headers?: Record<string, string>; base?: string };

export function post(path: string, body: unknown, { headers = {}, base = BASE }: RequestOptions = {}) {
  return new Request(`${base}/api/payments/${path}`, {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

export function client(deps: PaymentsDeps) {
  const json = async <T = Record<string, unknown>>(response: Promise<Response>) => {
    const result = await response;
    return { status: result.status, body: (await result.json()) as T, headers: result.headers };
  };
  type OrderReply = {
    orderId: string;
    accessKey: string;
    providerOrderId: string;
    amountPaise: number;
    status: string;
    error?: string;
  };
  type StatusReply = {
    status: string;
    entitled: boolean;
    generationsUsed: number;
    amountPaise: number;
    keyId?: string;
    providerOrderId?: string;
  };
  const credentials = (order: { orderId: string; accessKey: string }) => ({
    orderId: order.orderId,
    accessKey: order.accessKey,
  });
  return {
    order: (body: unknown, options?: RequestOptions) => json<OrderReply>(handleOrderRequest(post("order", body, options), deps)),
    status: (order: { orderId: string; accessKey: string }, refresh = false) =>
      json<StatusReply>(handleStatusRequest(post("status", { ...credentials(order), refresh }), deps)),
    simulate: (order: { orderId: string; accessKey: string }, outcome: string) =>
      json<{ outcome: string; error?: string }>(
        handleSimulateRequest(post("test/simulate", { ...credentials(order), outcome }), deps)
      ),
    confirm: (body: unknown) => json<{ status?: string; error?: string }>(handleConfirmRequest(post("confirm", body), deps)),
    token: (order: { orderId: string; accessKey: string }) =>
      json<{ token?: string; expiresAt?: number; error?: string }>(
        handleDownloadTokenRequest(post("download-token", credentials(order)), deps)
      ),
    report: (token: string, body: unknown) =>
      handleReportRequest(post("report", body, { headers: { authorization: `Bearer ${token}` } }), deps),
    webhook: (body: string, eventId: string | null, signature: string) =>
      json<{ outcome?: string; error?: string }>(
        handleWebhookRequest(
          post("webhook", body, {
            headers: {
              "x-razorpay-signature": signature,
              ...(eventId ? { "x-razorpay-event-id": eventId } : {}),
            },
          }),
          deps
        )
      ),
  };
}

export const salaryBody = { kind: "salary", regime: "new", annualCtc: 1_800_000 };

export async function count(db: SqlClient, table: string, where = "true"): Promise<number> {
  const [row] = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table} WHERE ${where}`);
  return row.n;
}
