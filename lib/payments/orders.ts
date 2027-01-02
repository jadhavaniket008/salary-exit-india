/**
 * Order state machine, payment event processing and entitlement. Server only.
 *
 *   created ──> paid ──> partially_refunded ──> refunded
 *     │  └────> failed ──> paid        (the provider allows a retry on the same order)
 *     └──────> cancelled
 *
 * `refunded` is final, so a late or replayed success cannot restore access.
 * Entitlement decision: any processed refund of the entitling payment, full or
 * partial, ends access. A refund of a duplicate (second) payment does not.
 *
 * Every change runs in one transaction with the order row locked.
 */

import { randomBytes } from "node:crypto";
import { getProduct } from "./products";
import * as repo from "./repository";
import { hmacSha256Hex, safeEqualHex, sha256Hex } from "./signature";
import type { SqlClient, SqlExecutor } from "./sql";
import type {
  Order,
  OrderStatus,
  PaymentEvent,
  PaymentMode,
  PaymentProvider,
  ProviderName,
  ProviderPayment,
  VerificationSource,
} from "./types";

/** Orders are only visible to the provider and mode that created them. */
export type PaymentContext = {
  db: SqlClient;
  provider: ProviderName;
  mode: PaymentMode;
  tokenSecret: string;
};

export const ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  created: ["paid", "failed", "cancelled", "partially_refunded", "refunded"],
  failed: ["paid", "cancelled", "partially_refunded", "refunded"],
  cancelled: ["partially_refunded", "refunded"],
  paid: ["partially_refunded", "refunded"],
  partially_refunded: ["refunded"],
  refunded: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

const actorFor = (source: VerificationSource): repo.AuditActor =>
  source === "checkout-signature" ? "buyer" : source;

/** Applies an allowed transition and writes the audit row. Disallowed moves change nothing. */
async function transition(
  tx: SqlExecutor,
  order: Order,
  to: OrderStatus,
  actor: repo.AuditActor,
  at: Date,
  patch: Partial<Order> = {}
): Promise<Order> {
  if (!canTransition(order.status, to)) return order;
  const next: Order = { ...order, ...patch, status: to, updatedAt: at };
  await repo.updateOrder(tx, next);
  await repo.appendAudit(tx, {
    actor,
    action: "order.status_changed",
    orderId: order.id,
    detail: { from: order.status, to },
    at,
  });
  return next;
}

const inContext = (ctx: PaymentContext, order: Order | null): Order | null =>
  order && order.provider === ctx.provider && order.mode === ctx.mode ? order : null;

/* ─── Creation ─────────────────────────────────────────────────────────────── */

/** Derived, so an idempotent replay can return the same key without storing it. */
export function accessKeyFor(orderId: string, secret: string): string {
  return Buffer.from(hmacSha256Hex(`access-key|${orderId}`, secret), "hex").toString("base64url");
}

export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

export type CreateOrderResult =
  | { ok: true; order: Order; accessKey: string; reused: boolean }
  | { ok: false; reason: "unknown-product" | "idempotency-conflict" };

export async function createOrder(
  ctx: PaymentContext,
  provider: PaymentProvider,
  input: { productId: unknown; idempotencyKey?: string | null },
  now: Date = new Date()
): Promise<CreateOrderResult> {
  const product = getProduct(input.productId);
  if (!product) return { ok: false, reason: "unknown-product" };
  const idempotencyHash = input.idempotencyKey ? sha256Hex(input.idempotencyKey) : null;

  const replay = async (): Promise<CreateOrderResult | null> => {
    if (!idempotencyHash) return null;
    const existing = await repo.findOrderByIdempotencyHash(ctx.db, idempotencyHash);
    if (!existing) return null;
    if (!inContext(ctx, existing) || existing.productId !== product.id) {
      return { ok: false, reason: "idempotency-conflict" };
    }
    return { ok: true, order: existing, accessKey: accessKeyFor(existing.id, ctx.tokenSecret), reused: true };
  };
  const previous = await replay();
  if (previous) return previous;

  // The database price must match the code catalogue before any provider order exists.
  if ((await repo.findCheckoutPrice(ctx.db, product.id)) !== product.amountPaise) {
    throw new Error("Product catalogue in the database does not match the server catalogue.");
  }

  const id = `se_${randomBytes(16).toString("hex")}`;
  const accessKey = accessKeyFor(id, ctx.tokenSecret);
  const { providerOrderId } = await provider.createOrder({
    amountPaise: product.amountPaise,
    currency: product.currency,
    receipt: id,
  });
  const order: Order = {
    id,
    productId: product.id,
    amountPaise: product.amountPaise,
    currency: product.currency,
    status: "created",
    provider: ctx.provider,
    mode: ctx.mode,
    providerOrderId,
    providerPaymentId: null,
    accessKeyHash: sha256Hex(accessKey),
    verifiedBy: null,
    createdAt: now,
    updatedAt: now,
  };
  const inserted = await ctx.db.transaction(async (tx) => {
    if (!(await repo.insertOrder(tx, order, idempotencyHash))) return false;
    await repo.appendAudit(tx, {
      actor: "buyer",
      action: "order.created",
      orderId: id,
      detail: { provider: ctx.provider, mode: ctx.mode, product: product.id },
      at: now,
    });
    return true;
  });
  if (!inserted) {
    // A concurrent request with the same key won; its provider order is the one to pay.
    const winner = await replay();
    if (winner) return winner;
    throw new Error("Order could not be stored.");
  }
  return { ok: true, order, accessKey, reused: false };
}

/** The order only when the caller holds its access key. */
export async function findOwnedOrder(
  ctx: PaymentContext,
  db: SqlExecutor,
  orderId: string,
  accessKey: string,
  { lock = false } = {}
): Promise<Order | null> {
  const order = inContext(ctx, await repo.findOrderById(db, orderId, { lock }));
  return order && safeEqualHex(order.accessKeyHash, sha256Hex(accessKey)) ? order : null;
}

export async function cancelOrder(
  ctx: PaymentContext,
  orderId: string,
  accessKey: string,
  now: Date = new Date()
): Promise<Order | null> {
  return ctx.db.transaction(async (tx) => {
    const order = await findOwnedOrder(ctx, tx, orderId, accessKey, { lock: true });
    return order ? transition(tx, order, "cancelled", "buyer", now) : null;
  });
}

/* ─── Payments and refunds ─────────────────────────────────────────────────── */

export type EventOutcome =
  | "applied"
  | "duplicate"
  | "duplicate-payment"
  | "no-change"
  | "ignored"
  | "unknown-order"
  | "amount-mismatch"
  | "needs-review";

/** `order` must be locked by the surrounding transaction. */
async function recordCapture(
  tx: SqlExecutor,
  order: Order,
  payment: { paymentId: string; amountPaise: number; currency: string },
  source: VerificationSource,
  at: Date
): Promise<EventOutcome> {
  const actor = actorFor(source);
  const note = (action: string) =>
    repo.appendAudit(tx, { actor, action, orderId: order.id, detail: { reference: payment.paymentId }, at });

  if (payment.amountPaise !== order.amountPaise || payment.currency !== order.currency) {
    await note("payment.amount_mismatch");
    return "amount-mismatch";
  }
  const known = await repo.findTransaction(tx, order.provider, payment.paymentId);
  if (known) return known.orderId === order.id ? "no-change" : "needs-review";

  const otherPaymentHolds =
    order.providerPaymentId !== null && order.providerPaymentId !== payment.paymentId;
  const isDuplicate = otherPaymentHolds || (await repo.hasPrimaryTransaction(tx, order.id));
  await repo.insertAttempt(tx, { orderId: order.id, paymentId: payment.paymentId, outcome: "succeeded", source, at });
  await repo.insertTransaction(tx, {
    provider: order.provider,
    paymentId: payment.paymentId,
    orderId: order.id,
    amountPaise: payment.amountPaise,
    currency: payment.currency,
    isDuplicate,
    source,
    at,
  });
  if (isDuplicate) {
    // Money was taken twice: keep the record so it can be refunded.
    await note("payment.duplicate");
    return "duplicate-payment";
  }
  await note("payment.verified");

  if (order.status === "cancelled") {
    // Money taken for a cancelled order must be refunded or honoured by a person.
    await repo.updateOrder(tx, { ...order, providerPaymentId: payment.paymentId, updatedAt: at });
    return "needs-review";
  }
  if (!canTransition(order.status, "paid")) return "no-change";
  const paid = await transition(tx, order, "paid", actor, at, {
    providerPaymentId: payment.paymentId,
    verifiedBy: source,
  });
  await repo.grantEntitlement(tx, paid, at);
  return "applied";
}

async function recordFailure(tx: SqlExecutor, order: Order, paymentId: string, at: Date): Promise<EventOutcome> {
  await repo.insertAttempt(tx, { orderId: order.id, paymentId, outcome: "failed", source: "webhook", at });
  const next = await transition(tx, order, "failed", "webhook", at);
  return next === order ? "no-change" : "applied";
}

async function recordRefund(
  tx: SqlExecutor,
  order: Order,
  event: Extract<PaymentEvent, { type: "refund-processed" | "refund-failed" }>,
  at: Date
): Promise<EventOutcome> {
  const status = event.type === "refund-processed" ? "processed" : "failed";
  let ofDuplicate = false;
  if (order.providerPaymentId !== null && order.providerPaymentId !== event.paymentId) {
    const other = await repo.findTransaction(tx, order.provider, event.paymentId);
    // A refund of a payment we do not know about needs a person, not automation.
    if (!other || other.orderId !== order.id) return "needs-review";
    ofDuplicate = true;
  }
  const inserted = await repo.insertRefund(tx, {
    provider: order.provider,
    refundId: event.refundId,
    orderId: order.id,
    paymentId: event.paymentId,
    amountPaise: event.amountPaise,
    status,
    at,
  });
  if (!inserted) return "no-change";
  await repo.appendAudit(tx, {
    actor: "webhook",
    action: `refund.${status}`,
    orderId: order.id,
    detail: { reference: event.refundId },
    at,
  });
  if (status === "failed") return "needs-review";
  if (ofDuplicate) return "applied";

  const refunded = await repo.sumProcessedRefunds(tx, order.provider, event.paymentId);
  const to: OrderStatus = refunded >= order.amountPaise ? "refunded" : "partially_refunded";
  await transition(tx, order, to, "webhook", at, { providerPaymentId: event.paymentId });
  if (await repo.revokeEntitlement(tx, order.id, to, at)) {
    await repo.appendAudit(tx, { actor: "webhook", action: "entitlement.revoked", orderId: order.id, at });
  }
  return "applied";
}

/**
 * Apply a webhook whose signature has already been verified. The event record
 * and its effects commit together, so a failure is retried by the provider and
 * a redelivery is reported as a duplicate. Transaction and refund ids are also
 * unique, so the same fact under a new event id changes nothing.
 */
export async function applyPaymentEvent(
  ctx: PaymentContext,
  input: { eventId: string; event: PaymentEvent; payloadSha256: string },
  now: Date = new Date()
): Promise<EventOutcome> {
  const { eventId, event, payloadSha256 } = input;
  return ctx.db.transaction(async (tx) => {
    const fresh = await repo.insertWebhookEvent(tx, {
      provider: ctx.provider,
      eventId,
      eventType: event.type === "ignored" ? event.name : event.type,
      payloadSha256,
      at: now,
    });
    if (!fresh) return "duplicate";

    let order: Order | null = null;
    let outcome: EventOutcome = "ignored";
    if (event.type !== "ignored") {
      if (event.providerOrderId) {
        order = await repo.findOrderByProviderOrderId(tx, ctx.provider, event.providerOrderId, { lock: true });
      }
      if (!order && (event.type === "refund-processed" || event.type === "refund-failed")) {
        order = await repo.findOrderByProviderPaymentId(tx, ctx.provider, event.paymentId, { lock: true });
      }
      order = inContext(ctx, order);

      if (!order) outcome = "unknown-order";
      else if (event.type === "payment-succeeded") {
        outcome = await recordCapture(tx, order, event, "webhook", now);
      } else if (event.type === "payment-failed") {
        outcome = await recordFailure(tx, order, event.paymentId, now);
      } else {
        outcome = await recordRefund(tx, order, event, now);
      }
    }
    await repo.setWebhookOutcome(tx, ctx.provider, eventId, outcome, order?.id ?? null);
    return outcome;
  });
}

/**
 * Record captured payments read straight from the provider’s API (recovery when
 * a webhook is late or lost). Payments with any refund are left to webhooks and
 * reconciliation so that access is never granted for returned money.
 */
export async function recordProviderPayments(
  ctx: PaymentContext,
  orderId: string,
  payments: readonly ProviderPayment[],
  source: "checkout-signature" | "reconciliation",
  now: Date = new Date()
): Promise<Order | null> {
  return ctx.db.transaction(async (tx) => {
    let order = inContext(ctx, await repo.findOrderById(tx, orderId, { lock: true }));
    if (!order) return null;
    for (const payment of payments) {
      if (payment.providerOrderId !== order.providerOrderId) continue;
      if (payment.status !== "captured" || payment.amountRefundedPaise > 0) continue;
      await recordCapture(
        tx,
        order,
        { paymentId: payment.id, amountPaise: payment.amountPaise, currency: payment.currency },
        source,
        now
      );
      order = (await repo.findOrderById(tx, orderId))!;
    }
    return order;
  });
}

export type ConfirmResult =
  | { ok: true; status: OrderStatus }
  | { ok: false; reason: "unauthorized" | "bad-signature" };

/**
 * The signature the checkout returned to the buyer’s browser proves the payment
 * belongs to this order. Access is granted only once the provider also reports
 * it captured; otherwise the order stays pending for the webhook.
 */
export async function confirmCheckoutPayment(
  ctx: PaymentContext,
  provider: PaymentProvider,
  input: { orderId: string; accessKey: string; paymentId: string; signature: string },
  now: Date = new Date()
): Promise<ConfirmResult> {
  const order = await findOwnedOrder(ctx, ctx.db, input.orderId, input.accessKey);
  if (!order) return { ok: false, reason: "unauthorized" };
  const valid = provider.verifyPaymentSignature({
    providerOrderId: order.providerOrderId,
    paymentId: input.paymentId,
    signature: input.signature,
  });
  if (!valid) return { ok: false, reason: "bad-signature" };
  let payment: ProviderPayment | null = null;
  try {
    payment = (await provider.fetchPayment?.(input.paymentId)) ?? null;
  } catch {
    // The provider could not be reached: the webhook will settle it.
  }
  if (!payment) return { ok: true, status: order.status };
  const updated = await recordProviderPayments(ctx, order.id, [payment], "checkout-signature", now);
  return { ok: true, status: updated?.status ?? order.status };
}

/* ─── Entitlement ──────────────────────────────────────────────────────────── */

export type Entitlement =
  | { entitled: true; order: Order }
  | { entitled: false; reason: "unauthorized" | "wrong-product" | "not-paid" };

export async function isEntitled(db: SqlExecutor, order: Order): Promise<boolean> {
  return order.status === "paid" && order.verifiedBy !== null && (await repo.hasActiveEntitlement(db, order.id));
}

/** Passes only for the buyer of a server-verified, un-refunded paid order. */
export async function checkEntitlement(
  ctx: PaymentContext,
  input: { orderId: string; accessKey: string; productId: string }
): Promise<Entitlement> {
  const order = await findOwnedOrder(ctx, ctx.db, input.orderId, input.accessKey);
  if (!order) return { entitled: false, reason: "unauthorized" };
  if (order.productId !== input.productId) return { entitled: false, reason: "wrong-product" };
  if (!(await isEntitled(ctx.db, order))) return { entitled: false, reason: "not-paid" };
  return { entitled: true, order };
}
