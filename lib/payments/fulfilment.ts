/**
 * Generates a paid report on demand. The inputs exist only for the duration of
 * the request; the database records the report type and size. Server only.
 */

import { isEntitled, type PaymentContext } from "./orders";
import type { ReportRenderer } from "./renderer";
import { parseReportRequest } from "./report-request";
import * as repo from "./repository";
import type { Order } from "./types";

/**
 * A purchase can be generated this many times (corrections and re-downloads).
 * Inputs are not stored, so this is what stops one purchase being unlimited.
 */
export const MAX_GENERATIONS_PER_ORDER = 5;

export type FulfilmentResult =
  | { ok: true; pdf: Uint8Array; reportType: string; used: number }
  | { ok: false; reason: "not-entitled" | "limit-reached" | "render-failed" }
  | { ok: false; reason: "invalid-input"; error: string };

export async function generateReport(
  ctx: PaymentContext,
  input: { order: Order; body: unknown; renderer: ReportRenderer },
  now: Date = new Date()
): Promise<FulfilmentResult> {
  const parsed = parseReportRequest(input.order.productId, input.body, now);
  if (!parsed.ok) return { ok: false, reason: "invalid-input", error: parsed.error };
  const reportType = parsed.report.type;

  // The row lock serialises concurrent requests, so the limit cannot be raced.
  const reservation = await ctx.db.transaction(async (tx) => {
    const order = await repo.findOrderById(tx, input.order.id, { lock: true });
    if (!order || !(await isEntitled(tx, order))) return "not-entitled" as const;
    const used = await repo.countFulfilments(tx, order.id, now);
    if (used >= MAX_GENERATIONS_PER_ORDER) return "limit-reached" as const;
    return { id: await repo.insertFulfilment(tx, order.id, reportType, now), used: used + 1 };
  });
  if (typeof reservation === "string") return { ok: false, reason: reservation };

  const finish = async (status: "generated" | "failed", size: number | null) => {
    await ctx.db.transaction(async (tx) => {
      await repo.finishFulfilment(tx, reservation.id, status, size, new Date());
      await repo.appendAudit(tx, {
        actor: "buyer",
        action: `report.${status}`,
        orderId: input.order.id,
        detail: { product: input.order.productId },
        at: new Date(),
      });
    });
  };

  let pdf: Uint8Array;
  try {
    pdf = await input.renderer(parsed.report);
  } catch {
    await finish("failed", null);
    return { ok: false, reason: "render-failed" };
  }
  await finish("generated", pdf.byteLength);
  return { ok: true, pdf, reportType, used: reservation.used };
}
