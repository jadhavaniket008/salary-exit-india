"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { formatInr } from "@/lib/format-inr";
import { ROUTES } from "@/lib/routes";
import { checkoutKey, ordersSnapshot, parseOrders, rememberOrder, subscribeToOrders } from "./order-storage";

export type CheckoutProduct = { id: string; name: string; priceInr: number; description: string };

type OrderReply = { orderId: string; accessKey: string; status: string; message?: string; error?: string };

async function createOrder(productId: string, idempotencyKey: string) {
  const response = await fetch("/api/payments/order", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ productId, idempotencyKey }),
  });
  return { response, body: (await response.json()) as OrderReply };
}

export function CheckoutProducts({ products }: { products: CheckoutProduct[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  // Two clicks can land before the first re-render.
  const inFlight = useRef(false);
  const snapshot = useSyncExternalStore(subscribeToOrders, ordersSnapshot, () => "");
  const { saved } = parseOrders(snapshot);

  useEffect(() => {
    trackEvent("checkout_view", {}, { once: true });
  }, []);

  async function buy(productId: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(productId);
    setError("");
    try {
      let { response, body } = await createOrder(productId, checkoutKey(productId));
      // The stored key belongs to a finished (or different-mode) order: start a new one.
      const finished = response.ok && body.status !== "created" && body.status !== "failed";
      if (finished || response.status === 409) {
        ({ response, body } = await createOrder(productId, checkoutKey(productId, { renew: true })));
      }
      if (!response.ok) throw new Error(body.message ?? "The order could not be created. Nothing was charged.");
      rememberOrder({ orderId: body.orderId, accessKey: body.accessKey, productId });
      trackEvent("checkout_order_created", { report_type: productId });
      router.push(ROUTES.checkoutOrder);
    } catch (failure) {
      setError(
        failure instanceof Error && failure.message ? failure.message : "Could not reach the server. Nothing was charged."
      );
      setBusy(null);
      inFlight.current = false;
    }
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p role="alert" className="rounded-xl border border-negative bg-negative-bg p-4 text-sm text-negative">
          {error}
        </p>
      ) : null}
      <ul className="space-y-3">
        {products.map((product) => (
          <li key={product.id} className="rounded-xl border border-border bg-surface p-4 sm:p-5">
            <h2 className="text-base font-semibold text-foreground">{product.name}</h2>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
              {formatInr(product.priceInr)}
            </p>
            <p className="mt-1 text-sm text-foreground-secondary">{product.description}</p>
            <Button className="mt-3 min-h-11 w-full sm:w-auto" disabled={busy !== null} onClick={() => buy(product.id)}>
              {busy === product.id ? "Creating your order…" : `Continue to pay ${formatInr(product.priceInr)}`}
              <span className="sr-only"> for {product.name}</span>
            </Button>
          </li>
        ))}
      </ul>
      {saved.length > 0 ? (
        <p className="text-sm text-foreground-secondary">
          <Link href={ROUTES.checkoutOrder} className="inline-flex min-h-11 items-center font-medium text-accent underline">
            Open your most recent order
          </Link>
        </p>
      ) : null}
    </div>
  );
}
