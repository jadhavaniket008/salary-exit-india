/**
 * Razorpay provider. Server only. Signature scheme references are in
 * ./signature.ts. Checked against the official docs on 31 December 2026:
 * - Orders:   https://razorpay.com/docs/api/orders/create/
 * - Payments: https://razorpay.com/docs/api/payments/fetch-all-payments/
 *             https://razorpay.com/docs/api/orders/fetch-payments/
 * - Webhooks: https://razorpay.com/docs/webhooks/payloads/payments/
 *             https://razorpay.com/docs/webhooks/payloads/refunds/
 * - Capture:  https://razorpay.com/docs/payments/payments/capture-settings/
 */

import { verifyHmacSha256 } from "./signature";
import type { PaymentEvent, PaymentProvider, ProviderPayment } from "./types";

const API = "https://api.razorpay.com/v1";
const PAGE_SIZE = 100;
const MAX_PAGES = 100;

export type RazorpayCredentials = { keyId: string; keySecret: string; webhookSecret: string };

type Json = Record<string, unknown>;

const asObject = (value: unknown): Json =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : {};
const asString = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
const asPaise = (value: unknown): number | null =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value <= 2_000_000_000 ? value : null;

export function parseRazorpayEvent(rawBody: string): PaymentEvent | null {
  let body: Json;
  try {
    body = asObject(JSON.parse(rawBody));
  } catch {
    return null;
  }
  const name = asString(body.event);
  if (!name) return null;
  const payload = asObject(body.payload);
  const payment = asObject(asObject(payload.payment).entity);
  const paymentId = asString(payment.id);
  const providerOrderId = asString(payment.order_id);

  if (name === "payment.captured" || name === "order.paid") {
    const amountPaise = asPaise(payment.amount);
    const currency = asString(payment.currency);
    if (!paymentId || !providerOrderId || !currency || amountPaise === null) return null;
    return { type: "payment-succeeded", providerOrderId, paymentId, amountPaise, currency };
  }
  if (name === "payment.failed") {
    if (!paymentId || !providerOrderId) return null;
    return { type: "payment-failed", providerOrderId, paymentId };
  }
  if (name === "refund.processed" || name === "refund.failed") {
    // An auto-refund of a payment that was never captured does not affect the order.
    if (payment.captured === false) return { type: "ignored", name: `${name}:uncaptured` };
    const refund = asObject(asObject(payload.refund).entity);
    const refundId = asString(refund.id);
    const refundPaymentId = asString(refund.payment_id) ?? paymentId;
    const amountPaise = asPaise(refund.amount);
    if (!refundId || !refundPaymentId || amountPaise === null) return null;
    return {
      type: name === "refund.processed" ? "refund-processed" : "refund-failed",
      providerOrderId,
      paymentId: refundPaymentId,
      refundId,
      amountPaise,
    };
  }
  return { type: "ignored", name: name.slice(0, 80) };
}

const STATUSES: readonly ProviderPayment["status"][] = ["created", "authorized", "captured", "refunded", "failed"];

/** Keeps ids, state and amounts; the payer’s email and phone are dropped here. */
export function toProviderPayment(value: unknown): ProviderPayment | null {
  const payment = asObject(value);
  const id = asString(payment.id);
  const status = STATUSES.find((s) => s === payment.status);
  const currency = asString(payment.currency);
  if (!id || !status || !currency || typeof payment.amount !== "number") return null;
  return {
    id,
    providerOrderId: asString(payment.order_id),
    status,
    currency,
    amountPaise: payment.amount,
    amountRefundedPaise: typeof payment.amount_refunded === "number" ? payment.amount_refunded : 0,
  };
}

export function createRazorpayProvider(
  credentials: RazorpayCredentials,
  fetchImpl: typeof fetch = fetch
): PaymentProvider {
  const authorization = `Basic ${Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString("base64")}`;

  async function call(path: string, init: RequestInit = {}): Promise<Json> {
    const response = await fetchImpl(`${API}${path}`, {
      ...init,
      headers: { authorization, ...(init.body ? { "content-type": "application/json" } : {}) },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Razorpay request failed with status ${response.status}.`);
    return asObject(await response.json());
  }

  const items = (body: Json) =>
    (Array.isArray(body.items) ? body.items : [])
      .map(toProviderPayment)
      .filter((p): p is ProviderPayment => p !== null);

  return {
    name: "razorpay",
    async createOrder({ amountPaise, currency, receipt }) {
      const order = await call("/orders", {
        method: "POST",
        body: JSON.stringify({ amount: amountPaise, currency, receipt }),
      });
      const id = asString(order.id);
      if (!id || order.amount !== amountPaise || order.currency !== currency) {
        throw new Error("Order response did not match the request.");
      }
      return { providerOrderId: id };
    },
    verifyPaymentSignature({ providerOrderId, paymentId, signature }) {
      return verifyHmacSha256(`${providerOrderId}|${paymentId}`, signature, credentials.keySecret);
    },
    verifyWebhookSignature(rawBody, signature) {
      return verifyHmacSha256(rawBody, signature, credentials.webhookSecret);
    },
    parseWebhookEvent: parseRazorpayEvent,
    async fetchPayment(paymentId) {
      return toProviderPayment(await call(`/payments/${encodeURIComponent(paymentId)}`));
    },
    async listOrderPayments(providerOrderId) {
      return items(await call(`/orders/${encodeURIComponent(providerOrderId)}/payments`));
    },
    async listPayments(from, to) {
      const all: ProviderPayment[] = [];
      for (let page = 0; page < MAX_PAGES; page++) {
        const query = new URLSearchParams({
          from: String(Math.floor(from.getTime() / 1000)),
          to: String(Math.ceil(to.getTime() / 1000)),
          count: String(PAGE_SIZE),
          skip: String(page * PAGE_SIZE),
        });
        const body = await call(`/payments?${query}`);
        all.push(...items(body));
        if (!Array.isArray(body.items) || body.items.length < PAGE_SIZE) return all;
      }
      throw new Error("Too many payments in this window; use a shorter one.");
    },
  };
}
