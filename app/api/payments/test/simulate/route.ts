import { paymentsDeps } from "@/lib/payments/deps";
import { handleSimulateRequest } from "@/lib/payments/http";

/** Local payment simulator. 404 everywhere the simulator is not allowed (see lib/payments/config.ts). */
export async function POST(request: Request) {
  return handleSimulateRequest(request, await paymentsDeps());
}
