import { paymentsDeps } from "@/lib/payments/deps";
import { handleWebhookRequest } from "@/lib/payments/http";

/** Signed provider events. Returns 503 until a provider and database are configured. */
export async function POST(request: Request) {
  return handleWebhookRequest(request, await paymentsDeps());
}
