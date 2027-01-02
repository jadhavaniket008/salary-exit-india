/**
 * Report differences between Razorpay and the database. Read-only.
 *
 *   npx tsx scripts/payments-reconcile.ts [--days 7]
 *
 * Needs DATABASE_URL, RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET. The key decides
 * whether test or live records are compared. Exit code: 0 clean, 2 mismatches,
 * 1 the job could not run. Output holds ids only.
 */

import { createRazorpayProvider } from "../lib/payments/razorpay";
import { reconcile } from "../lib/payments/reconcile";
import { postgresClient } from "../lib/payments/sql";

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const days = args.includes("--days") ? Number(args[args.indexOf("--days") + 1]) : 7;
  const url = process.env.DATABASE_URL?.trim();
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
  const mode = keyId.startsWith("rzp_test_") ? "test" : keyId.startsWith("rzp_live_") ? "live" : null;
  if (!url || !mode || !keySecret || !Number.isFinite(days) || days <= 0 || days > 90) {
    console.error("Set DATABASE_URL, RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET; --days must be 1 to 90.");
    return 1;
  }

  const db = postgresClient(url, { max: 1 });
  try {
    const provider = createRazorpayProvider({ keyId, keySecret, webhookSecret: "" });
    const to = new Date();
    const from = new Date(to.getTime() - days * 86_400_000);
    const report = await reconcile(db, {
      provider: "razorpay",
      mode,
      from,
      to,
      payments: await provider.listPayments!(from, to),
      fetchPayment: provider.fetchPayment,
    });
    console.log(
      `${mode} mode, last ${days} days: ${report.providerPayments} provider payments, ` +
        `${report.recordedPayments} recorded, ${report.mismatches.length} mismatches.`
    );
    for (const m of report.mismatches) {
      console.log(`${m.kind}\torder=${m.orderId ?? "-"}\tpayment=${m.paymentId ?? "-"}\t${m.note}`);
    }
    return report.mismatches.length ? 2 : 0;
  } finally {
    await db.close();
  }
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : "Reconciliation failed.");
    process.exit(1);
  }
);
