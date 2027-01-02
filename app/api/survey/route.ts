import { getPaymentsDatabase } from "@/lib/payments/store";
import { handleSurveySubmit, surveyRawAccessDenied } from "@/lib/survey/http";

/** Returns 503 unless the survey flag, database and token secret are all set. */
export async function POST(request: Request) {
  return handleSurveySubmit(request, { env: process.env, db: getPaymentsDatabase() });
}

export async function GET() {
  return surveyRawAccessDenied();
}
