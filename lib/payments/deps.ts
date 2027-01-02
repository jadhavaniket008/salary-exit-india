/** The running site’s dependencies for the payment handlers. Server only. */

import type { PaymentsDeps } from "./http";
import { loadReportRenderer } from "./renderer";
import { getPaymentsDatabase } from "./store";

export async function paymentsDeps(): Promise<PaymentsDeps> {
  const db = getPaymentsDatabase();
  // No database means every payment route already fails closed. Skip loading the
  // PDF renderer so a disabled checkout does not import pdf-lib and fonts.
  return { env: process.env, db, renderer: db ? await loadReportRenderer() : null };
}
