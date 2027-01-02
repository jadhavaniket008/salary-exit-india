import { paymentsDeps } from "@/lib/payments/deps";
import { handleOrderRequest } from "@/lib/payments/http";

/** Returns 503 unless sales are enabled, configured and backed by a database. */
export async function POST(request: Request) {
  return handleOrderRequest(request, await paymentsDeps());
}
