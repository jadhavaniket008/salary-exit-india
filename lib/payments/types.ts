/**
 * Provider-agnostic payment types. Server only — client components may import
 * types from here, never values.
 */

export type ProductId = "salary-report" | "offer-report" | "negotiation-pack";

export type OrderStatus = "created" | "failed" | "cancelled" | "paid" | "partially_refunded" | "refunded";

export type ProviderName = "razorpay" | "test";

export type PaymentMode = "test" | "live";

/** How the server verified a payment. */
export type VerificationSource = "checkout-signature" | "webhook" | "reconciliation";

export type Order = {
  id: string;
  productId: ProductId;
  /** Copied from the server catalogue when the order is created. */
  amountPaise: number;
  currency: "INR";
  status: OrderStatus;
  provider: ProviderName;
  mode: PaymentMode;
  providerOrderId: string;
  providerPaymentId: string | null;
  /** SHA-256 of the buyer’s access key; the key itself is not stored. */
  accessKeyHash: string;
  /** Null until the server has verified payment. */
  verifiedBy: VerificationSource | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PaymentEvent =
  | {
      type: "payment-succeeded";
      providerOrderId: string;
      paymentId: string;
      amountPaise: number;
      currency: string;
    }
  | { type: "payment-failed"; providerOrderId: string; paymentId: string }
  | {
      type: "refund-processed" | "refund-failed";
      providerOrderId: string | null;
      paymentId: string;
      refundId: string;
      amountPaise: number;
    }
  | { type: "ignored"; name: string };

/** A payment as the provider reports it. No payer contact details are kept. */
export type ProviderPayment = {
  id: string;
  providerOrderId: string | null;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  amountPaise: number;
  currency: string;
  amountRefundedPaise: number;
};

export interface PaymentProvider {
  readonly name: ProviderName;
  createOrder(input: { amountPaise: number; currency: "INR"; receipt: string }): Promise<{ providerOrderId: string }>;
  /** `providerOrderId` must come from the server’s own order record. */
  verifyPaymentSignature(input: { providerOrderId: string; paymentId: string; signature: string }): boolean;
  /** `rawBody` must be the request bytes exactly as received. */
  verifyWebhookSignature(rawBody: string | Uint8Array, signature: string): boolean;
  /** Null when the body is not a well-formed event. */
  parseWebhookEvent(rawBody: string): PaymentEvent | null;
  /** Absent for the simulator, which keeps no records of its own. */
  fetchPayment?(paymentId: string): Promise<ProviderPayment | null>;
  listOrderPayments?(providerOrderId: string): Promise<ProviderPayment[]>;
  listPayments?(from: Date, to: Date): Promise<ProviderPayment[]>;
}
