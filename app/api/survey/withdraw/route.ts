import { getPaymentsDatabase } from "@/lib/payments/store";
import { handleSurveyWithdraw } from "@/lib/survey/http";

export async function POST(request: Request) {
  return handleSurveyWithdraw(request, { env: process.env, db: getPaymentsDatabase() });
}
