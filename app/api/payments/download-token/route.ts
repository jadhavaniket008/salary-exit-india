import { paymentsDeps } from "@/lib/payments/deps";
import { handleDownloadTokenRequest } from "@/lib/payments/http";

export async function POST(request: Request) {
  return handleDownloadTokenRequest(request, await paymentsDeps());
}
