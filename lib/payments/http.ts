/**
 * Request handling for /api/payments/*. Kept outside the route files so it can
 * be tested against PGlite. Server only.
 *
 * Nothing here logs request bodies, access keys, tokens or report inputs.
 */

import { getPaymentsGate, type GateOptions, type PaymentsConfig, type PaymentsEnv } from "./config";
import { issueDownloadToken, redeemDownloadToken } from "./download-token";
import { generateReport, MAX_GENERATIONS_PER_ORDER } from "./fulfilment";
import {
  applyPaymentEvent,
  confirmCheckoutPayment,
  createOrder,
  findOwnedOrder,
  IDEMPOTENCY_KEY_PATTERN,
  isEntitled,
  recordProviderPayments,
  type PaymentContext,
} from "./orders";
import { getProduct } from "./products";
import { checkRateLimit, clientAddress, RATE_RULES, type RateRule } from "./rate-limit";
import { createRazorpayProvider } from "./razorpay";
import { renderPlainTestPdf, type ReportRenderer } from "./renderer";
import * as repo from "./repository";
import { sha256Hex } from "./signature";
import type { SqlClient } from "./sql";
import { buildSimulatedWebhook, createTestProvider, SIMULATED_OUTCOMES } from "./test-provider";
import type { Order, PaymentProvider } from "./types";

export const BODY_LIMITS = {
  order: 2 * 1024,
  confirm: 4 * 1024,
  report: 32 * 1024,
  webhook: 256 * 1024,
} as const;

export type PaymentsDeps = {
  env: PaymentsEnv;
  db: SqlClient | null;
  renderer: ReportRenderer | null;
  createProvider?: (config: PaymentsConfig) => PaymentProvider;
  now?: () => Date;
};

type Purpose = GateOptions["purpose"];

type Active = {
  ctx: PaymentContext;
  config: PaymentsConfig;
  provider: PaymentProvider;
  renderer: ReportRenderer | null;
  now: Date;
};

const NO_STORE = { "cache-control": "no-store" };

const respond = (status: number, body: Record<string, unknown>, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { ...NO_STORE, ...headers } });

export function requestHosts(request: Request): string[] {
  return [request.headers.get("host"), request.headers.get("x-forwarded-host"), new URL(request.url).host].filter(
    (host): host is string => Boolean(host)
  );
}

const defaultProvider = (config: PaymentsConfig): PaymentProvider =>
  config.provider === "test" ? createTestProvider(config.webhookSecret) : createRazorpayProvider(config);

/** Null when payments may not run for this request. */
function activate(request: Request, deps: PaymentsDeps, purpose: Purpose): Active | null {
  const gate = getPaymentsGate(deps.env, { purpose, hosts: requestHosts(request) });
  if (!gate.enabled || !deps.db) return null;
  const { config } = gate;
  // The placeholder PDF exists for the simulator only; real money needs the real renderer.
  const renderer = deps.renderer ?? (config.provider === "test" ? renderPlainTestPdf : null);
  // Never take money for something that cannot be delivered.
  if (purpose === "sell" && !renderer) return null;
  return {
    ctx: { db: deps.db, provider: config.provider, mode: config.mode, tokenSecret: config.tokenSecret },
    config,
    provider: (deps.createProvider ?? defaultProvider)(config),
    renderer,
    now: deps.now?.() ?? new Date(),
  };
}

export type Availability =
  | { available: false }
  | { available: true; provider: "razorpay" | "test"; mode: "test" | "live" };

/** For pages: whether a purchase can actually be completed from these hosts. */
export function getCheckoutAvailability(deps: PaymentsDeps, hosts: readonly string[]): Availability {
  const gate = getPaymentsGate(deps.env, { purpose: "sell", hosts });
  if (!gate.enabled || !deps.db || (!deps.renderer && gate.config.provider !== "test")) return { available: false };
  return { available: true, provider: gate.config.provider, mode: gate.config.mode };
}

const disabled = (message: string) => respond(503, { error: "payments_disabled", message });

/** Reads at most `limit` bytes; null when the body is larger. */
async function readBody(request: Request, limit: number): Promise<Buffer | null> {
  if (Number(request.headers.get("content-length") ?? 0) > limit) return null;
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks);
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
}

async function readJson(request: Request, limit: number): Promise<Record<string, unknown> | Response> {
  const bytes = await readBody(request, limit);
  if (!bytes) return respond(413, { error: "payload_too_large", message: "That request is too large." });
  try {
    const body: unknown = JSON.parse(bytes.toString("utf8"));
    if (typeof body === "object" && body !== null && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    // Reported below.
  }
  return respond(400, { error: "invalid_request", message: "Send a JSON object." });
}

async function limited(request: Request, active: Active, rule: RateRule, subject?: string): Promise<Response | null> {
  const result = await checkRateLimit(
    active.ctx.db,
    rule,
    subject ?? clientAddress(request),
    active.ctx.tokenSecret,
    active.now
  );
  if (result.allowed) return null;
  return respond(
    429,
    { error: "rate_limited", message: "Too many requests. Wait a few minutes and try again." },
    { "retry-after": String(result.retryAfterSeconds) }
  );
}

/** Database or provider failures become a plain 500; details stay out of the response and body out of logs. */
async function guarded(work: () => Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    console.error("payments request failed", error instanceof Error ? error.name : "Error", typeof code === "string" ? code : "");
    return respond(500, { error: "server_error", message: "Something went wrong on our side. Try again." });
  }
}

const string = (value: unknown, max = 200): string =>
  typeof value === "string" && value.length <= max ? value : "";

const notFound = () =>
  respond(404, { error: "order_not_found", message: "No order matches these details." });

export function handleOrderRequest(request: Request, deps: PaymentsDeps): Promise<Response> {
  return guarded(async () => {
    const active = activate(request, deps, "sell");
    if (!active) return disabled("Paid reports are not on sale. No order was created and nothing was charged.");
    const blocked = await limited(request, active, RATE_RULES.order);
    if (blocked) return blocked;

    const body = await readJson(request, BODY_LIMITS.order);
    if (body instanceof Response) return body;
    const rawKey = body.idempotencyKey ?? request.headers.get("idempotency-key") ?? undefined;
    if (rawKey !== undefined && (typeof rawKey !== "string" || !IDEMPOTENCY_KEY_PATTERN.test(rawKey))) {
      return respond(400, { error: "invalid_request", message: "The idempotency key is not valid." });
    }

    // Only productId and the idempotency key are read. Any amount or price is ignored.
    let created;
    try {
      created = await createOrder(
        active.ctx,
        active.provider,
        { productId: body.productId, idempotencyKey: rawKey },
        active.now
      );
    } catch {
      return respond(502, { error: "order_failed", message: "The order could not be created. Nothing was charged." });
    }
    if (!created.ok) {
      return created.reason === "unknown-product"
        ? respond(400, { error: "unknown_product", message: "That product does not exist." })
        : respond(409, { error: "idempotency_conflict", message: "Start a new checkout for this product." });
    }
    const { order, accessKey, reused } = created;
    return respond(reused ? 200 : 201, {
      orderId: order.id,
      accessKey,
      productId: order.productId,
      providerOrderId: order.providerOrderId,
      amountPaise: order.amountPaise,
      currency: order.currency,
      status: order.status,
    });
  });
}

export function handleWebhookRequest(request: Request, deps: PaymentsDeps): Promise<Response> {
  return guarded(async () => {
    const active = activate(request, deps, "service");
    if (!active) return disabled("Payment webhooks are not being processed.");

    const bytes = await readBody(request, BODY_LIMITS.webhook);
    if (!bytes) return respond(413, { error: "payload_too_large" });
    const signature = request.headers.get("x-razorpay-signature") ?? "";
    if (!active.provider.verifyWebhookSignature(bytes, signature)) {
      return respond(401, { error: "invalid_signature" });
    }
    const eventId = request.headers.get("x-razorpay-event-id");
    if (!eventId || eventId.length > 200) return respond(400, { error: "missing_event_id" });
    const event = active.provider.parseWebhookEvent(bytes.toString("utf8"));
    if (!event) return respond(400, { error: "invalid_event" });

    // A database failure returns 500 so the provider retries.
    const outcome = await applyPaymentEvent(
      active.ctx,
      { eventId, event, payloadSha256: sha256Hex(bytes.toString("utf8")) },
      active.now
    );
    return respond(200, { received: true, outcome });
  });
}

export function handleConfirmRequest(request: Request, deps: PaymentsDeps): Promise<Response> {
  return guarded(async () => {
    const active = activate(request, deps, "service");
    if (!active) return disabled("Payment confirmation is not available.");
    const blocked = await limited(request, active, RATE_RULES.confirm);
    if (blocked) return blocked;
    const body = await readJson(request, BODY_LIMITS.confirm);
    if (body instanceof Response) return body;

    const result = await confirmCheckoutPayment(
      active.ctx,
      active.provider,
      {
        orderId: string(body.orderId),
        accessKey: string(body.accessKey),
        paymentId: string(body.paymentId),
        signature: string(body.signature),
      },
      active.now
    );
    if (result.ok) return respond(200, { status: result.status });
    return result.reason === "unauthorized"
      ? notFound()
      : respond(400, { error: "bad_signature", message: "The payment details could not be verified." });
  });
}

/** While an order is unpaid, ask the provider directly in case a webhook was lost. */
async function recoverFromProvider(request: Request, active: Active, order: Order): Promise<Order> {
  if (order.status !== "created" && order.status !== "failed") return order;
  if (!active.provider.listOrderPayments) return order;
  if (await limited(request, active, RATE_RULES.providerLookup, order.id)) return order;
  try {
    const payments = await active.provider.listOrderPayments(order.providerOrderId);
    return (await recordProviderPayments(active.ctx, order.id, payments, "reconciliation", active.now)) ?? order;
  } catch {
    return order;
  }
}

export function handleStatusRequest(request: Request, deps: PaymentsDeps): Promise<Response> {
  return guarded(async () => {
    const active = activate(request, deps, "service");
    if (!active) return disabled("Order status is not available right now.");
    const blocked = await limited(request, active, RATE_RULES.status);
    if (blocked) return blocked;
    const body = await readJson(request, BODY_LIMITS.confirm);
    if (body instanceof Response) return body;

    let order = await findOwnedOrder(active.ctx, active.ctx.db, string(body.orderId), string(body.accessKey));
    if (!order) return notFound();
    if (body.refresh === true) order = await recoverFromProvider(request, active, order);

    const entitled = await isEntitled(active.ctx.db, order);
    return respond(200, {
      orderId: order.id,
      productId: order.productId,
      productName: getProduct(order.productId)?.name ?? order.productId,
      amountPaise: order.amountPaise,
      status: order.status,
      entitled,
      generationsUsed: await repo.countFulfilments(active.ctx.db, order.id, active.now),
      generationsLimit: MAX_GENERATIONS_PER_ORDER,
      provider: order.provider,
      mode: order.mode,
      // What the checkout widget needs to take (or retry) payment.
      ...(active.config.provider === "razorpay" && (order.status === "created" || order.status === "failed")
        ? { keyId: active.config.keyId, providerOrderId: order.providerOrderId }
        : {}),
    });
  });
}

export function handleDownloadTokenRequest(request: Request, deps: PaymentsDeps): Promise<Response> {
  return guarded(async () => {
    const active = activate(request, deps, "service");
    if (!active) return disabled("Downloads are not available right now.");
    const blocked = await limited(request, active, RATE_RULES.downloadToken);
    if (blocked) return blocked;
    const body = await readJson(request, BODY_LIMITS.confirm);
    if (body instanceof Response) return body;

    const issued = await issueDownloadToken(
      active.ctx,
      { orderId: string(body.orderId), accessKey: string(body.accessKey) },
      active.now.getTime()
    );
    if (!issued) {
      return respond(403, { error: "not_entitled", message: "This order does not have a paid, active purchase." });
    }
    return respond(200, issued);
  });
}

export function handleReportRequest(request: Request, deps: PaymentsDeps): Promise<Response> {
  return guarded(async () => {
    const active = activate(request, deps, "service");
    if (!active?.renderer) return disabled("Report generation is not available right now.");
    const blocked = await limited(request, active, RATE_RULES.download);
    if (blocked) return blocked;

    const token = /^Bearer ([A-Za-z0-9_.-]{1,600})$/.exec(request.headers.get("authorization") ?? "")?.[1];
    const order = token ? await redeemDownloadToken(active.ctx, token, active.now.getTime()) : null;
    if (!order) {
      return respond(403, { error: "not_entitled", message: "The download link is invalid, expired or no longer paid." });
    }
    const orderBlocked = await limited(request, active, RATE_RULES.downloadPerOrder, order.id);
    if (orderBlocked) return orderBlocked;

    const body = await readJson(request, BODY_LIMITS.report);
    if (body instanceof Response) return body;
    const result = await generateReport(active.ctx, { order, body, renderer: active.renderer }, active.now);
    if (!result.ok) {
      if (result.reason === "invalid-input") return respond(400, { error: "invalid_input", message: result.error });
      if (result.reason === "not-entitled") {
        return respond(403, { error: "not_entitled", message: "This order does not have an active purchase." });
      }
      if (result.reason === "limit-reached") {
        return respond(409, {
          error: "limit_reached",
          message: `This purchase has already produced ${MAX_GENERATIONS_PER_ORDER} reports. Contact us if you need help.`,
        });
      }
      return respond(500, {
        error: "render_failed",
        message: "The report could not be produced. Your purchase is unaffected; try again.",
      });
    }
    return new Response(new Uint8Array(result.pdf), {
      status: 200,
      headers: {
        ...NO_STORE,
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="salaryexit-${result.reportType}.pdf"`,
        "x-content-type-options": "nosniff",
      },
    });
  });
}

/** Local simulator only: builds a signed webhook and sends it through the normal webhook path. */
export function handleSimulateRequest(request: Request, deps: PaymentsDeps): Promise<Response> {
  return guarded(async () => {
    const active = activate(request, deps, "service");
    if (!active || active.config.provider !== "test") return respond(404, { error: "not_found" });
    const body = await readJson(request, BODY_LIMITS.confirm);
    if (body instanceof Response) return body;
    const outcome = SIMULATED_OUTCOMES.find((value) => value === body.outcome);
    if (!outcome) return respond(400, { error: "invalid_request", message: "Unknown simulated outcome." });
    const order = await findOwnedOrder(active.ctx, active.ctx.db, string(body.orderId), string(body.accessKey));
    if (!order) return notFound();

    const hook = buildSimulatedWebhook(order, outcome, active.config.webhookSecret);
    const headers = new Headers({ "x-razorpay-signature": hook.signature, "x-razorpay-event-id": hook.eventId });
    for (const name of ["host", "x-forwarded-host"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    return handleWebhookRequest(
      new Request(new URL("/api/payments/webhook", request.url), { method: "POST", headers, body: hook.body }),
      deps
    );
  });
}
