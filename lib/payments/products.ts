/**
 * Server-side product catalogue. Amounts come from the central report prices;
 * any price sent by a browser is ignored.
 */

import { REPORT_PRICES_INR } from "@/lib/reports/catalogue";
import type { ProductId } from "./types";

export type Product = { id: ProductId; name: string; amountPaise: number; currency: "INR" };

const product = (id: ProductId, name: string, priceInr: number): Product => ({
  id,
  name,
  amountPaise: priceInr * 100,
  currency: "INR",
});

export const PRODUCTS: Readonly<Record<ProductId, Product>> = {
  "salary-report": product("salary-report", "Salary or payslip report", REPORT_PRICES_INR.salaryReport),
  "offer-report": product("offer-report", "Offer comparison report", REPORT_PRICES_INR.offerReport),
  "negotiation-pack": product("negotiation-pack", "Negotiation pack", REPORT_PRICES_INR.negotiationPack),
};

export function getProduct(id: unknown): Product | null {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(PRODUCTS, id)
    ? PRODUCTS[id as ProductId]
    : null;
}
