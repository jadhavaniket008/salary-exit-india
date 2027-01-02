/**
 * HMAC-SHA256 helpers (node:crypto). Server only.
 *
 * Razorpay’s documented scheme, checked 31 December 2026 (the official SDK is
 * not a dependency of this project — re-check these pages before enabling):
 * - Payment: hex HMAC-SHA256 of `order_id|razorpay_payment_id` keyed with the key secret.
 *   https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/
 * - Webhook: hex HMAC-SHA256 of the raw request body keyed with the webhook
 *   secret, sent in `X-Razorpay-Signature`; duplicates share `x-razorpay-event-id`.
 *   https://razorpay.com/docs/webhooks/validate-test/
 */

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export function hmacSha256Hex(message: string | Uint8Array, secret: string): string {
  return createHmac("sha256", secret).update(message).digest("hex");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Constant-time comparison of two SHA-256 hex digests. Anything malformed is unequal. */
export function safeEqualHex(expected: string, received: string): boolean {
  const pattern = /^[0-9a-f]{64}$/i;
  if (!pattern.test(expected) || !pattern.test(received)) return false;
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(received, "hex"));
}

export function verifyHmacSha256(message: string | Uint8Array, signature: string, secret: string): boolean {
  if (!secret) return false;
  return safeEqualHex(hmacSha256Hex(message, secret), signature);
}
