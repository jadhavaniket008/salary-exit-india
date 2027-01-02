"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { formatInr } from "@/lib/format-inr";
import { ROUTES } from "@/lib/routes";
import {
  announceOrdersChanged,
  ordersSnapshot,
  parseOrders,
  recoveryLink,
  rememberOrder,
  subscribeToOrders,
  type SavedOrder,
} from "./order-storage";
import { ReportForm } from "./ReportForm";

/** Everything shown here comes from /api/payments/status, never from the URL or the checkout widget. */
type ServerOrder = {
  orderId: string;
  productId: string;
  productName: string;
  amountPaise: number;
  status: "created" | "failed" | "cancelled" | "paid" | "partially_refunded" | "refunded";
  entitled: boolean;
  generationsUsed: number;
  generationsLimit: number;
  provider: "razorpay" | "test";
  mode: "test" | "live";
  keyId?: string;
  providerOrderId?: string;
};

type View =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "unavailable"; message: string }
  | { kind: "order"; order: ServerOrder };

type RazorpayWidget = new (options: Record<string, unknown>) => { open(): void };

function loadRazorpay(): Promise<RazorpayWidget> {
  const scope = window as Window & { Razorpay?: RazorpayWidget };
  if (scope.Razorpay) return Promise.resolve(scope.Razorpay);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => (scope.Razorpay ? resolve(scope.Razorpay) : reject(new Error("missing")));
    script.onerror = () => {
      script.remove();
      reject(new Error("blocked"));
    };
    document.body.appendChild(script);
  });
}

const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

async function fetchStatus(saved: SavedOrder, refresh: boolean): Promise<View> {
  try {
    const response = await post("/api/payments/status", {
      orderId: saved.orderId,
      accessKey: saved.accessKey,
      refresh,
    });
    if (response.status === 404) return { kind: "not-found" };
    const body = (await response.json()) as ServerOrder & { message?: string };
    if (!response.ok) return { kind: "unavailable", message: body.message ?? "Order status is not available right now." };
    return { kind: "order", order: body };
  } catch {
    return { kind: "unavailable", message: "Could not reach the server. Check your connection." };
  }
}

const panel = "rounded-xl border p-4 sm:p-5";
const linkClass = "inline-flex min-h-11 items-center text-sm font-medium text-accent underline";

export function OrderStatusView() {
  const snapshot = useSyncExternalStore(subscribeToOrders, ordersSnapshot, () => null);
  const current = snapshot === null ? null : parseOrders(snapshot).current;
  const orderId = current?.orderId ?? "";
  const accessKey = current?.accessKey ?? "";

  const [result, setResult] = useState<{ orderId: string; view: View } | null>(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);

  async function load(refresh: boolean) {
    const view = await fetchStatus({ orderId, accessKey }, refresh);
    setResult({ orderId, view });
    return view;
  }

  useEffect(() => {
    if (!orderId) return;
    let stale = false;
    void fetchStatus({ orderId, accessKey }, true).then((view) => {
      if (stale) return;
      setResult({ orderId, view });
      if (view.kind !== "order") return;
      rememberOrder({ orderId, accessKey, productId: view.order.productId });
      const report_type = view.order.productId;
      if (view.order.status === "paid") trackEvent("checkout_payment_verified", { report_type }, { once: true });
      if (view.order.status === "failed") trackEvent("checkout_payment_failed", { report_type }, { once: true });
    });
    return () => {
      stale = true;
    };
  }, [orderId, accessKey]);

  // A recovery link opened in a tab already on this page changes only the fragment.
  useEffect(() => {
    const adopt = () => {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const o = params.get("o");
      const k = params.get("k");
      if (!o || !k) return;
      window.history.replaceState(null, "", window.location.pathname);
      rememberOrder({ orderId: o, accessKey: k });
    };
    adopt();
    announceOrdersChanged();
    window.addEventListener("hashchange", adopt);
    return () => window.removeEventListener("hashchange", adopt);
  }, []);

  /** Ask the server until the payment is confirmed or we give up. */
  async function awaitConfirmation() {
    setNotice("Confirming your payment with the server…");
    for (let attempt = 0; attempt < 8; attempt++) {
      const view = await load(true);
      if (view.kind !== "order" || view.order.status === "paid") break;
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
    setNotice("");
  }

  async function checkAgain() {
    setBusy("check");
    await load(true);
    setBusy("");
  }

  async function simulate(outcome: "success" | "failure") {
    setBusy(outcome);
    setNotice("");
    try {
      const response = await post("/api/payments/test/simulate", { orderId, accessKey, outcome });
      if (!response.ok) setNotice("The simulator did not accept that request.");
      await load(false);
    } catch {
      setNotice("Could not reach the server.");
    }
    setBusy("");
  }

  async function pay(order: ServerOrder) {
    setBusy("pay");
    setNotice("");
    try {
      const Razorpay = await loadRazorpay();
      new Razorpay({
        key: order.keyId,
        order_id: order.providerOrderId,
        amount: order.amountPaise,
        currency: "INR",
        name: "SalaryExit India",
        description: order.productName,
        handler: (response: { razorpay_payment_id: string; razorpay_signature: string }) => {
          void post("/api/payments/confirm", {
            orderId,
            accessKey,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          })
            .catch(() => null)
            .then(awaitConfirmation)
            .finally(() => setBusy(""));
        },
        modal: {
          ondismiss: () => {
            void load(true).finally(() => setBusy(""));
          },
        },
      }).open();
    } catch {
      setNotice("The payment window could not be opened. Check ad or script blockers. Nothing was charged.");
      setBusy("");
    }
  }

  async function copyLink(saved: SavedOrder) {
    try {
      await navigator.clipboard.writeText(recoveryLink(window.location.origin, ROUTES.checkoutOrder, saved));
      setCopied(true);
    } catch {
      setNotice("Copying is blocked in this browser. Select the link below and copy it.");
    }
  }

  const view: View =
    snapshot === null || (current && result?.orderId !== orderId)
      ? { kind: "loading" }
      : !current
        ? { kind: "not-found" }
        : result!.view;

  if (view.kind === "loading") {
    return <p role="status" className="text-sm text-foreground-secondary">Checking your order with the server…</p>;
  }

  if (view.kind === "not-found") {
    return (
      <div className={`${panel} border-border bg-surface space-y-2`}>
        <h2 className="text-lg font-semibold text-foreground">No order to show</h2>
        <p className="text-sm text-foreground-secondary">
          Open the recovery link you saved for your purchase, in this browser or any other. If you paid and cannot find it,
          contact us with the payment reference from your bank or UPI app.
        </p>
        <p className="flex flex-wrap gap-x-4">
          <Link href={ROUTES.checkout} className={linkClass}>See paid reports</Link>
          <Link href={ROUTES.contact} className={linkClass}>Contact us</Link>
        </p>
      </div>
    );
  }

  if (view.kind === "unavailable") {
    return (
      <div className={`${panel} border-border-strong bg-warning-bg space-y-2`}>
        <h2 className="text-lg font-semibold text-warning">Status unavailable</h2>
        <p className="text-sm text-warning">{view.message} Do not pay again for the same report.</p>
        <p className="flex flex-wrap items-center gap-x-4">
          <Button variant="secondary" className="min-h-11" disabled={busy !== ""} onClick={checkAgain}>Try again</Button>
          <Link href={ROUTES.contact} className={linkClass}>Contact us</Link>
        </p>
      </div>
    );
  }

  const { order } = view;
  const unpaid = order.status === "created" || order.status === "failed";
  const paid = order.status === "paid" && order.entitled;
  const link = current ? recoveryLink("", ROUTES.checkoutOrder, current) : "";
  const heading = paid
    ? "Payment confirmed"
    : order.status === "created"
      ? "Payment not confirmed yet"
      : order.status === "failed"
        ? "Payment failed"
        : order.status === "cancelled"
          ? "Order cancelled"
          : order.status === "paid"
            ? "Access needs checking"
            : "Order refunded";
  const explanation = paid
    ? "The server has verified this payment. Create your report below."
    : order.status === "created"
      ? "No verified payment has reached us for this order. If money has left your account, do not pay again: check again in a few minutes."
      : order.status === "failed"
        ? "The provider reported that the payment did not go through. No report is unlocked. You can try again on the same order."
        : order.status === "cancelled"
          ? "This order is closed. If you were charged, contact us."
          : order.status === "paid"
            ? "This order is paid but has no active access. Contact us."
            : "A refund was recorded, so access to this report has ended.";

  return (
    <div className="space-y-5">
      {order.mode === "test" ? (
        <p className={`${panel} border-border-strong bg-warning-bg text-sm font-medium text-warning`}>
          Test mode: no real money moves.
        </p>
      ) : null}

      <section
        aria-live="polite"
        data-testid="order-status"
        data-status={order.status}
        className={`${panel} space-y-2 ${paid ? "border-accent-solid bg-accent-light" : order.status === "failed" ? "border-negative bg-negative-bg" : "border-border-strong bg-surface"}`}
      >
        <h2 className="text-lg font-semibold text-foreground">{heading}</h2>
        <p className="text-sm text-foreground-secondary">{explanation}</p>
        <p className="text-sm text-foreground">
          {order.productName} · {formatInr(order.amountPaise / 100)}
        </p>
        <p className="break-all text-xs text-foreground-muted">Order reference: {order.orderId}</p>
        {notice ? <p role="status" className="text-sm font-medium text-foreground">{notice}</p> : null}

        {unpaid ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {order.provider === "test" ? (
              <>
                <Button className="min-h-11" disabled={busy !== ""} onClick={() => simulate("success")}>Simulate successful payment</Button>
                <Button variant="secondary" className="min-h-11" disabled={busy !== ""} onClick={() => simulate("failure")}>Simulate failed payment</Button>
              </>
            ) : order.keyId && order.providerOrderId ? (
              <Button className="min-h-11" disabled={busy !== ""} onClick={() => pay(order)}>
                {order.status === "failed" ? "Try payment again" : `Pay ${formatInr(order.amountPaise / 100)}`}
              </Button>
            ) : null}
            <Button variant="secondary" className="min-h-11" disabled={busy !== ""} onClick={checkAgain}>Check payment status</Button>
          </div>
        ) : null}
        {!unpaid && !paid ? <Link href={ROUTES.contact} className={linkClass}>Contact us</Link> : null}
      </section>

      {current && (paid || unpaid) ? (
        <section className={`${panel} border-border bg-surface space-y-2`}>
          <h2 className="text-base font-semibold text-foreground">Save your recovery link</h2>
          <p className="text-sm text-foreground-secondary">
            There is no account. This link is the only way to reach the order from another browser, and anyone who has it can
            use the purchase.
          </p>
          <Button variant="secondary" className="min-h-11" onClick={() => copyLink(current)}>
            {copied ? "Link copied" : "Copy recovery link"}
          </Button>
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-foreground">Show the link</summary>
            <p data-testid="recovery-link" className="break-all font-mono text-xs text-foreground-secondary">
              {typeof window === "undefined" ? link : `${window.location.origin}${link}`}
            </p>
          </details>
        </section>
      ) : null}

      {paid && current ? (
        <ReportForm
          key={current.orderId}
          order={current}
          productId={order.productId}
          remaining={order.generationsLimit - order.generationsUsed}
          onGenerated={() => void load(false)}
        />
      ) : null}
    </div>
  );
}
