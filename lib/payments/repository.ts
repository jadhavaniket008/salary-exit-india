/** Every SQL statement of the payment code (schema: db/migrations). Server only. */

import type { SqlExecutor, SqlRow } from "./sql";
import type {
  Order,
  OrderStatus,
  PaymentMode,
  ProductId,
  ProviderName,
  VerificationSource,
} from "./types";

export type AuditActor = "buyer" | "webhook" | "reconciliation" | "system" | "operator";

export type AuditDetail = Partial<
  Record<"from" | "to" | "outcome" | "reference" | "provider" | "mode" | "product", string>
>;

const ORDER_COLUMNS = `id, product_id, amount_paise, currency, status, provider, mode, provider_order_id,
  provider_payment_id, access_key_hash, verified_by, created_at, updated_at`;

function toOrder(row: SqlRow): Order {
  return {
    id: row.id as string,
    productId: row.product_id as ProductId,
    amountPaise: row.amount_paise as number,
    currency: row.currency as "INR",
    status: row.status as OrderStatus,
    provider: row.provider as ProviderName,
    mode: row.mode as PaymentMode,
    providerOrderId: row.provider_order_id as string,
    providerPaymentId: (row.provider_payment_id as string | null) ?? null,
    accessKeyHash: row.access_key_hash as string,
    verifiedBy: (row.verified_by as VerificationSource | null) ?? null,
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

async function selectOrder(db: SqlExecutor, where: string, params: string[], lock: boolean): Promise<Order | null> {
  const [row] = await db.query(
    `SELECT ${ORDER_COLUMNS} FROM orders WHERE ${where}${lock ? " FOR UPDATE" : ""}`,
    params
  );
  return row ? toOrder(row) : null;
}

/** `lock` takes a row lock; use it only inside a transaction. */
export const findOrderById = (db: SqlExecutor, id: string, { lock = false } = {}) =>
  selectOrder(db, "id = $1", [id], lock);

export const findOrderByProviderOrderId = (db: SqlExecutor, provider: ProviderName, providerOrderId: string, { lock = false } = {}) =>
  selectOrder(db, "provider = $1 AND provider_order_id = $2", [provider, providerOrderId], lock);

export const findOrderByProviderPaymentId = (db: SqlExecutor, provider: ProviderName, paymentId: string, { lock = false } = {}) =>
  selectOrder(db, "provider = $1 AND provider_payment_id = $2", [provider, paymentId], lock);

export const findOrderByIdempotencyHash = (db: SqlExecutor, hash: string) =>
  selectOrder(db, "idempotency_key_hash = $1", [hash], false);

/** The price the database holds for a product on sale, or null. */
export async function findCheckoutPrice(db: SqlExecutor, productId: string): Promise<number | null> {
  const [row] = await db.query<{ amount_paise: number }>(
    "SELECT amount_paise FROM products WHERE id = $1 AND channel = 'checkout'",
    [productId]
  );
  return row ? row.amount_paise : null;
}

/** False when the idempotency key is already used. */
export async function insertOrder(db: SqlExecutor, order: Order, idempotencyHash: string | null): Promise<boolean> {
  const rows = await db.query(
    `INSERT INTO orders (id, product_id, amount_paise, currency, status, provider, mode, provider_order_id,
       access_key_hash, idempotency_key_hash, created_at, updated_at)
     VALUES ($1, $2, $3::int, $4, $5, $6, $7, $8, $9, $10, $11::timestamptz, $11::timestamptz)
     ON CONFLICT (idempotency_key_hash) DO NOTHING
     RETURNING id`,
    [
      order.id,
      order.productId,
      order.amountPaise,
      order.currency,
      order.status,
      order.provider,
      order.mode,
      order.providerOrderId,
      order.accessKeyHash,
      idempotencyHash,
      order.createdAt,
    ]
  );
  return rows.length === 1;
}

export async function updateOrder(db: SqlExecutor, order: Order): Promise<void> {
  await db.query(
    `UPDATE orders SET status = $2, provider_payment_id = $3, verified_by = $4, updated_at = $5::timestamptz
     WHERE id = $1`,
    [order.id, order.status, order.providerPaymentId, order.verifiedBy, order.updatedAt]
  );
}

export async function appendAudit(
  db: SqlExecutor,
  entry: { actor: AuditActor; action: string; orderId: string | null; detail?: AuditDetail; at: Date }
): Promise<void> {
  await db.query(
    `INSERT INTO audit_log (occurred_at, actor, action, order_id, detail)
     VALUES ($1::timestamptz, $2, $3, $4, $5::text::jsonb)`,
    [entry.at, entry.actor, entry.action, entry.orderId, JSON.stringify(entry.detail ?? {})]
  );
}

/** False when this provider event id was already recorded. */
export async function insertWebhookEvent(
  db: SqlExecutor,
  event: { provider: ProviderName; eventId: string; eventType: string; payloadSha256: string; at: Date }
): Promise<boolean> {
  const rows = await db.query(
    `INSERT INTO webhook_events (provider, event_id, event_type, payload_sha256, outcome, received_at)
     VALUES ($1, $2, $3, $4, 'processing', $5::timestamptz)
     ON CONFLICT (provider, event_id) DO NOTHING
     RETURNING event_id`,
    [event.provider, event.eventId, event.eventType, event.payloadSha256, event.at]
  );
  return rows.length === 1;
}

export async function setWebhookOutcome(
  db: SqlExecutor,
  provider: ProviderName,
  eventId: string,
  outcome: string,
  orderId: string | null
): Promise<void> {
  await db.query("UPDATE webhook_events SET outcome = $3, order_id = $4 WHERE provider = $1 AND event_id = $2", [
    provider,
    eventId,
    outcome,
    orderId,
  ]);
}

export async function insertAttempt(
  db: SqlExecutor,
  attempt: { orderId: string; paymentId: string; outcome: "succeeded" | "failed"; source: VerificationSource; at: Date }
): Promise<void> {
  await db.query(
    `INSERT INTO payment_attempts (order_id, provider_payment_id, outcome, source, created_at)
     VALUES ($1, $2, $3, $4, $5::timestamptz)
     ON CONFLICT (order_id, provider_payment_id, outcome) DO NOTHING`,
    [attempt.orderId, attempt.paymentId, attempt.outcome, attempt.source, attempt.at]
  );
}

export async function findTransaction(db: SqlExecutor, provider: ProviderName, paymentId: string) {
  const [row] = await db.query<{ order_id: string; is_duplicate: boolean }>(
    "SELECT order_id, is_duplicate FROM transactions WHERE provider = $1 AND provider_payment_id = $2",
    [provider, paymentId]
  );
  return row ? { orderId: row.order_id, isDuplicate: row.is_duplicate } : null;
}

export async function hasPrimaryTransaction(db: SqlExecutor, orderId: string): Promise<boolean> {
  const rows = await db.query("SELECT 1 FROM transactions WHERE order_id = $1 AND NOT is_duplicate", [orderId]);
  return rows.length > 0;
}

export async function insertTransaction(
  db: SqlExecutor,
  tx: {
    provider: ProviderName;
    paymentId: string;
    orderId: string;
    amountPaise: number;
    currency: string;
    isDuplicate: boolean;
    source: VerificationSource;
    at: Date;
  }
): Promise<void> {
  await db.query(
    `INSERT INTO transactions (provider, provider_payment_id, order_id, amount_paise, currency, is_duplicate,
       verified_by, verified_at)
     VALUES ($1, $2, $3, $4::int, $5, $6::boolean, $7, $8::timestamptz)`,
    [tx.provider, tx.paymentId, tx.orderId, tx.amountPaise, tx.currency, tx.isDuplicate, tx.source, tx.at]
  );
}

export async function grantEntitlement(db: SqlExecutor, order: Order, at: Date): Promise<void> {
  await db.query(
    `INSERT INTO entitlements (order_id, product_id, granted_at) VALUES ($1, $2, $3::timestamptz)
     ON CONFLICT (order_id) DO NOTHING`,
    [order.id, order.productId, at]
  );
}

/** True when an active entitlement was revoked. */
export async function revokeEntitlement(db: SqlExecutor, orderId: string, reason: string, at: Date): Promise<boolean> {
  const rows = await db.query(
    `UPDATE entitlements SET revoked_at = $2::timestamptz, revoke_reason = $3
     WHERE order_id = $1 AND revoked_at IS NULL RETURNING order_id`,
    [orderId, at, reason]
  );
  return rows.length === 1;
}

export async function hasActiveEntitlement(db: SqlExecutor, orderId: string): Promise<boolean> {
  const rows = await db.query("SELECT 1 FROM entitlements WHERE order_id = $1 AND revoked_at IS NULL", [orderId]);
  return rows.length === 1;
}

/** False when this refund id was already recorded. */
export async function insertRefund(
  db: SqlExecutor,
  refund: {
    provider: ProviderName;
    refundId: string;
    orderId: string;
    paymentId: string;
    amountPaise: number;
    status: "processed" | "failed";
    at: Date;
  }
): Promise<boolean> {
  const rows = await db.query(
    `INSERT INTO refunds (provider, provider_refund_id, order_id, provider_payment_id, amount_paise, status, recorded_at)
     VALUES ($1, $2, $3, $4, $5::int, $6, $7::timestamptz)
     ON CONFLICT (provider, provider_refund_id) DO NOTHING
     RETURNING provider_refund_id`,
    [refund.provider, refund.refundId, refund.orderId, refund.paymentId, refund.amountPaise, refund.status, refund.at]
  );
  return rows.length === 1;
}

export async function sumProcessedRefunds(db: SqlExecutor, provider: ProviderName, paymentId: string): Promise<number> {
  const [row] = await db.query<{ total: number }>(
    `SELECT coalesce(sum(amount_paise), 0)::int AS total FROM refunds
     WHERE provider = $1 AND provider_payment_id = $2 AND status = 'processed'`,
    [provider, paymentId]
  );
  return row.total;
}

/** A pending generation older than this is treated as abandoned. */
const PENDING_EXPIRY_MS = 5 * 60 * 1000;

export async function countFulfilments(db: SqlExecutor, orderId: string, now: Date): Promise<number> {
  const [row] = await db.query<{ count: number }>(
    `SELECT count(*)::int AS count FROM report_fulfilments
     WHERE order_id = $1 AND (status = 'generated' OR (status = 'pending' AND requested_at > $2::timestamptz))`,
    [orderId, new Date(now.getTime() - PENDING_EXPIRY_MS)]
  );
  return row.count;
}

export async function insertFulfilment(db: SqlExecutor, orderId: string, reportType: string, at: Date): Promise<string> {
  const [row] = await db.query<{ id: string }>(
    `INSERT INTO report_fulfilments (order_id, report_type, status, requested_at)
     VALUES ($1, $2, 'pending', $3::timestamptz) RETURNING id::text AS id`,
    [orderId, reportType, at]
  );
  return row.id;
}

export async function finishFulfilment(
  db: SqlExecutor,
  id: string,
  status: "generated" | "failed",
  byteSize: number | null,
  at: Date
): Promise<void> {
  await db.query(
    `UPDATE report_fulfilments SET status = $2, byte_size = $3::int, completed_at = $4::timestamptz
     WHERE id = $1::bigint`,
    [id, status, byteSize, at]
  );
}

/** Counts one hit in a fixed window and returns the total for that window. */
export async function hitRateLimit(db: SqlExecutor, bucket: string, windowStart: Date): Promise<number> {
  const [row] = await db.query<{ hits: number }>(
    `INSERT INTO rate_limits (bucket, window_start, hits) VALUES ($1, $2::timestamptz, 1)
     ON CONFLICT (bucket, window_start) DO UPDATE SET hits = rate_limits.hits + 1
     RETURNING hits`,
    [bucket, windowStart]
  );
  return row.hits;
}

export async function deleteRateLimitsBefore(db: SqlExecutor, before: Date): Promise<void> {
  await db.query("DELETE FROM rate_limits WHERE window_start < $1::timestamptz", [before]);
}
