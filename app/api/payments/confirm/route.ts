import { paymentsDeps } from "@/lib/payments/deps";
import { handleConfirmRequest } from "@/lib/payments/http";

/** Verifies the signature the checkout widget returned to the browser. */
export async function POST(request: Request) {
  return handleConfirmRequest(request, await paymentsDeps());
}
