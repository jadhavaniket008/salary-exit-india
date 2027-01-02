import { getPaymentsDatabase } from "@/lib/payments/store";
import { handleSurveyAggregates } from "@/lib/survey/http";

/** Aggregate-only. Never returns a raw contribution. */
export async function GET(request: Request) {
  return handleSurveyAggregates(request, { env: process.env, db: getPaymentsDatabase() });
}
