import { paymentsDeps } from "@/lib/payments/deps";
import { handleReportRequest } from "@/lib/payments/http";

/** Renders a paid report from inputs sent with the request. The inputs are not stored. */
export async function POST(request: Request) {
  return handleReportRequest(request, await paymentsDeps());
}
