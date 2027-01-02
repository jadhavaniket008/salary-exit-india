/**
 * Short-lived signed download tokens (HMAC-SHA256 with expiry). Server only.
 * Sent in the Authorization header, never in a URL, and never logged. The order
 * is checked again on redemption, so a refund revokes a live token.
 */

import { checkEntitlement, isEntitled, type PaymentContext } from "./orders";
import { findOrderById } from "./repository";
import { hmacSha256Hex, verifyHmacSha256 } from "./signature";
import type { Order, PaymentMode } from "./types";

export const DOWNLOAD_TOKEN_TTL_MS = 15 * 60 * 1000;

export type DownloadClaims = { orderId: string; productId: string; mode: PaymentMode; expiresAt: number };

// A derived key keeps token signatures separate from other uses of the secret.
const tokenKey = (secret: string) => hmacSha256Hex("download-token", secret);

export function signDownloadToken(claims: DownloadClaims, secret: string): string {
  if (!secret) throw new Error("A token secret is required.");
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${body}.${hmacSha256Hex(body, tokenKey(secret))}`;
}

export type TokenCheck = { ok: true; claims: DownloadClaims } | { ok: false; reason: "invalid" | "expired" };

export function verifyDownloadToken(token: string, secret: string, now: number = Date.now()): TokenCheck {
  const [body, signature, extra] = token.split(".");
  if (!secret || !body || !signature || extra !== undefined || !verifyHmacSha256(body, signature, tokenKey(secret))) {
    return { ok: false, reason: "invalid" };
  }
  let claims: Partial<DownloadClaims>;
  try {
    claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<DownloadClaims>;
  } catch {
    return { ok: false, reason: "invalid" };
  }
  const { orderId, productId, mode, expiresAt } = claims;
  if (
    typeof orderId !== "string" ||
    typeof productId !== "string" ||
    (mode !== "test" && mode !== "live") ||
    typeof expiresAt !== "number"
  ) {
    return { ok: false, reason: "invalid" };
  }
  if (now >= expiresAt) return { ok: false, reason: "expired" };
  return { ok: true, claims: { orderId, productId, mode, expiresAt } };
}

/** Null unless the caller is entitled. */
export async function issueDownloadToken(
  ctx: PaymentContext,
  input: { orderId: string; accessKey: string },
  now: number = Date.now()
): Promise<{ token: string; expiresAt: number } | null> {
  const order = await findOrderById(ctx.db, input.orderId);
  if (!order) return null;
  const entitlement = await checkEntitlement(ctx, { ...input, productId: order.productId });
  if (!entitlement.entitled) return null;
  const expiresAt = now + DOWNLOAD_TOKEN_TTL_MS;
  return {
    token: signDownloadToken(
      { orderId: order.id, productId: order.productId, mode: ctx.mode, expiresAt },
      ctx.tokenSecret
    ),
    expiresAt,
  };
}

/** The paid order behind a valid, unexpired token; null otherwise. */
export async function redeemDownloadToken(
  ctx: PaymentContext,
  token: string,
  now: number = Date.now()
): Promise<Order | null> {
  const check = verifyDownloadToken(token, ctx.tokenSecret, now);
  if (!check.ok || check.claims.mode !== ctx.mode) return null;
  const order = await findOrderById(ctx.db, check.claims.orderId);
  if (!order || order.productId !== check.claims.productId) return null;
  if (order.provider !== ctx.provider || order.mode !== ctx.mode) return null;
  return (await isEntitled(ctx.db, order)) ? order : null;
}
