/**
 * Compares what the provider says happened with what the database recorded.
 * Read-only: it reports and never changes a record. Server only.
 */

import type { SqlExecutor } from "./sql";
import type { PaymentMode, ProviderName, ProviderPayment } from "./types";

export type MismatchKind =
  | "captured-not-recorded"
  | "unknown-order"
  | "recorded-not-captured"
  | "missing-at-provider"
  | "amount-mismatch"
  | "refund-mismatch"
  | "duplicate-payment-unrefunded"
  | "paid-without-entitlement"
  | "entitled-without-payment"
  | "webhook-needs-review";

export type Mismatch = {
  kind: MismatchKind;
  orderId: string | null;
  paymentId: string | null;
  note: string;
};

export type ReconcileInput = {
  provider: ProviderName;
  mode: PaymentMode;
  /** Every provider payment created between `from` and `to`. */
  payments: readonly ProviderPayment[];
  from: Date;
  to: Date;
  /** Looks up a payment the window listing did not contain. */
  fetchPayment?: (paymentId: string) => Promise<ProviderPayment | null>;
};

type Recorded = {
  order_id: string;
  provider_payment_id: string;
  amount_paise: number;
  is_duplicate: boolean;
  refunded: number;
};

const RECORDED = `SELECT t.order_id, t.provider_payment_id, t.amount_paise, t.is_duplicate,
    coalesce((SELECT sum(r.amount_paise) FROM refunds r
              WHERE r.provider = t.provider AND r.provider_payment_id = t.provider_payment_id
                AND r.status = 'processed'), 0)::int AS refunded
  FROM transactions t JOIN orders o ON o.id = t.order_id
  WHERE t.provider = $1 AND o.mode = $2`;

export async function reconcile(db: SqlExecutor, input: ReconcileInput) {
  const { provider, mode, payments, from, to } = input;
  const mismatches: Mismatch[] = [];
  const add = (kind: MismatchKind, orderId: string | null, paymentId: string | null, note: string) =>
    mismatches.push({ kind, orderId, paymentId, note });

  const seen = new Set<string>();
  const checkPayment = async (payment: ProviderPayment, recorded: Recorded | undefined) => {
    const captured = payment.status === "captured" || payment.status === "refunded";
    if (!recorded) {
      if (!captured) return;
      const [order] = await db.query<{ id: string }>(
        "SELECT id FROM orders WHERE provider = $1 AND mode = $2 AND provider_order_id = $3",
        [provider, mode, payment.providerOrderId]
      );
      if (order) add("captured-not-recorded", order.id, payment.id, "The provider captured this payment.");
      else add("unknown-order", null, payment.id, "Captured payment with no order here.");
      return;
    }
    if (!captured) {
      add("recorded-not-captured", recorded.order_id, payment.id, `The provider reports ${payment.status}.`);
    }
    if (payment.amountPaise !== recorded.amount_paise) {
      add("amount-mismatch", recorded.order_id, payment.id, `Provider ${payment.amountPaise}, recorded ${recorded.amount_paise} paise.`);
    }
    if (payment.amountRefundedPaise !== recorded.refunded) {
      add("refund-mismatch", recorded.order_id, payment.id, `Provider ${payment.amountRefundedPaise}, recorded ${recorded.refunded} paise refunded.`);
    }
  };

  for (const payment of payments) {
    seen.add(payment.id);
    const [recorded] = await db.query<Recorded>(`${RECORDED} AND t.provider_payment_id = $3`, [provider, mode, payment.id]);
    await checkPayment(payment, recorded);
  }

  const inWindow = await db.query<Recorded>(
    `${RECORDED} AND t.verified_at >= $3::timestamptz AND t.verified_at <= $4::timestamptz`,
    [provider, mode, from, to]
  );
  for (const recorded of inWindow) {
    if (seen.has(recorded.provider_payment_id)) continue;
    const found = (await input.fetchPayment?.(recorded.provider_payment_id).catch(() => null)) ?? null;
    if (found) await checkPayment(found, recorded);
    else add("missing-at-provider", recorded.order_id, recorded.provider_payment_id, "Recorded here but not returned by the provider.");
  }

  // Money taken twice stays on the list until it is refunded, whatever the window.
  const duplicates = await db.query<Recorded>(`${RECORDED} AND t.is_duplicate`, [provider, mode]);
  for (const row of duplicates) {
    if (row.refunded < row.amount_paise) {
      add("duplicate-payment-unrefunded", row.order_id, row.provider_payment_id, "Refund this second payment.");
    }
  }

  const inconsistent = await db.query<{ id: string; status: string; active: boolean }>(
    `SELECT o.id, o.status, (e.order_id IS NOT NULL AND e.revoked_at IS NULL) AS active
     FROM orders o LEFT JOIN entitlements e ON e.order_id = o.id
     WHERE o.provider = $1 AND o.mode = $2
       AND (o.status = 'paid') <> (e.order_id IS NOT NULL AND e.revoked_at IS NULL)`,
    [provider, mode]
  );
  for (const row of inconsistent) {
    add(row.active ? "entitled-without-payment" : "paid-without-entitlement", row.id, null, `Order status is ${row.status}.`);
  }

  const review = await db.query<{ order_id: string | null; event_id: string; outcome: string }>(
    `SELECT order_id, event_id, outcome FROM webhook_events
     WHERE provider = $1 AND outcome IN ('needs-review', 'amount-mismatch')
       AND received_at >= $2::timestamptz AND received_at <= $3::timestamptz`,
    [provider, from, to]
  );
  for (const row of review) {
    add("webhook-needs-review", row.order_id, null, `Event ${row.event_id}: ${row.outcome}.`);
  }

  return { providerPayments: payments.length, recordedPayments: inWindow.length, mismatches };
}
