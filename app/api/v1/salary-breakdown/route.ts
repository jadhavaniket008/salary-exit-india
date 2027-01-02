import { createApiLimiter, handleSalaryBreakdown } from "@/lib/business/api";
import { FEATURE_FLAGS } from "@/lib/feature-flags";

// Per server instance and reset on restart; see the API docs page.
const limiter = createApiLimiter();

export async function POST(request: Request) {
  return handleSalaryBreakdown(request, {
    keyHashes: process.env.SALARY_API_KEYS,
    pilotEnabled: FEATURE_FLAGS.recruiterPilot,
    limiter,
  });
}
