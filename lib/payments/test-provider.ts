/**
 * Local payment simulator for development and automated tests. No money and no
 * network: it issues order ids and builds Razorpay-shaped webhooks signed with
 * PAYMENTS_TEST_WEBHOOK_SECRET, which go through the normal webhook path.
 *
 * config.ts refuses it on Vercel, in production and on any non-loopback host.
 */

import { randomBytes } from "node:crypto";
import { parseRazorpayEvent } from "./razorpay";
import { hmacSha256Hex, verifyHmacSha256 } from "./signature";
import type { Order, PaymentProvider } from "./types";

export const SIMULATED_OUTCOMES = ["success", "failure", "refund", "partial-refund"] as const;
export type SimulatedOutcome = (typeof SIMULATED_OUTCOMES)[number];

const id = (prefix: string) => `${prefix}_sim_${randomBytes(10).toString("hex")}`;

export function createTestProvider(webhookSecret: string): PaymentProvider {
  return {
    name: "test",
    async createOrder() {
      return { providerOrderId: id("order") };
    },
    verifyPaymentSignature({ providerOrderId, paymentId, signature }) {
      return verifyHmacSha256(`${providerOrderId}|${paymentId}`, signature, webhookSecret);
    },
    verifyWebhookSignature(rawBody, signature) {
      return verifyHmacSha256(rawBody, signature, webhookSecret);
    },
    parseWebhookEvent: parseRazorpayEvent,
  };
}

export type SimulatedWebhook = { body: string; signature: string; eventId: string };

export function buildSimulatedWebhook(
  order: Pick<Order, "providerOrderId" | "providerPaymentId" | "amountPaise" | "currency">,
  outcome: SimulatedOutcome,
  webhookSecret: string
): SimulatedWebhook {
  const refund = outcome === "refund" || outcome === "partial-refund";
  const paymentId = refund && order.providerPaymentId ? order.providerPaymentId : id("pay");
  const event = refund ? "refund.processed" : outcome === "success" ? "payment.captured" : "payment.failed";
  const amount = outcome === "partial-refund" ? Math.floor(order.amountPaise / 2) : order.amountPaise;
  const body = JSON.stringify({
    event,
    payload: {
      payment: {
        entity: {
          id: paymentId,
          order_id: order.providerOrderId,
          amount: order.amountPaise,
          currency: order.currency,
          captured: outcome !== "failure",
        },
      },
      ...(refund ? { refund: { entity: { id: id("rfnd"), payment_id: paymentId, amount } } } : {}),
    },
  });
  return { body, signature: hmacSha256Hex(body, webhookSecret), eventId: id("evt") };
}
