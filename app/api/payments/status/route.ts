import { paymentsDeps } from "@/lib/payments/deps";
import { handleStatusRequest } from "@/lib/payments/http";

/** Server-verified order status. POST so the access key never appears in a URL. */
export async function POST(request: Request) {
  return handleStatusRequest(request, await paymentsDeps());
}
