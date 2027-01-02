/**
 * Flags for functionality that depends on credentials, storage, partners or
 * commercial approval. All fail closed: unset means off.
 * (Literal process.env access so Next.js can inline the values.)
 */

export const FEATURE_FLAGS = {
  /** Paid report checkout. Needs a payment provider, order storage and webhooks. */
  paidReports: process.env.NEXT_PUBLIC_ENABLE_PAID_REPORTS === "true",
  /** Anonymous salary survey submission. Needs a database and abuse controls. */
  salarySurvey: process.env.NEXT_PUBLIC_ENABLE_SALARY_SURVEY === "true",
  /** Paid recruiter pilot features. */
  recruiterPilot: process.env.NEXT_PUBLIC_ENABLE_RECRUITER_PILOT === "true",
  /** Contextual partner recommendations. Also requires at least one approved partner record. */
  partnerships: process.env.NEXT_PUBLIC_ENABLE_PARTNERSHIPS === "true",
} as const;
