/**
 * Proposed report catalogue. The one place report prices are set — the payments
 * product list derives its amounts from here, never from the browser.
 *
 * Nothing here is on sale through SalaryExit checkout.
 */

export const REPORT_PRICES_INR = {
  salaryReport: 99,
  offerReport: 149,
  negotiationPack: 249,
  personalisedReview: 499,
  recruiterMonthly: 999,
} as const;

export type CatalogueItemId =
  | "free"
  | "salary-report"
  | "offer-report"
  | "negotiation-pack"
  | "personalised-review"
  | "recruiter-pilot"
  | "business";

export type CatalogueAvailability = "free" | "not-on-sale" | "external-service" | "pilot-only" | "on-request";

export type CatalogueItem = {
  id: CatalogueItemId;
  name: string;
  /** Null for custom pricing. */
  priceInr: number | null;
  priceLabel: string;
  description: string;
  availability: CatalogueAvailability;
};

export const CATALOGUE_AVAILABILITY_LABEL: Record<CatalogueAvailability, string> = {
  free: "Available now",
  "not-on-sale": "Not on sale yet",
  "external-service": "External service on Topmate",
  "pilot-only": "Pilot only — not self-serve",
  "on-request": "By enquiry",
};

export const PAID_CHECKOUT_NOTICE =
  "Paid checkout is not open. SalaryExit cannot take payment for any report at present; the prices below are proposed.";

export const REPORT_CATALOGUE: readonly CatalogueItem[] = [
  {
    id: "free",
    name: "Free",
    priceInr: 0,
    priceLabel: "₹0",
    description: "All core calculators, on-screen results, these sample previews and their PDFs, and browser printing.",
    availability: "free",
  },
  {
    id: "salary-report",
    name: "Salary or payslip report",
    priceInr: REPORT_PRICES_INR.salaryReport,
    priceLabel: `₹${REPORT_PRICES_INR.salaryReport}`,
    description: "Component-wise breakdown with assumptions and a checklist.",
    availability: "not-on-sale",
  },
  {
    id: "offer-report",
    name: "Offer comparison report",
    priceInr: REPORT_PRICES_INR.offerReport,
    priceLabel: `₹${REPORT_PRICES_INR.offerReport}`,
    description: "Side-by-side take-home, structure and questions to ask before accepting.",
    availability: "not-on-sale",
  },
  {
    id: "negotiation-pack",
    name: "Negotiation pack",
    priceInr: REPORT_PRICES_INR.negotiationPack,
    priceLabel: `₹${REPORT_PRICES_INR.negotiationPack}`,
    description: "Counter-offer figures, alternative structures and drafts in one downloadable file.",
    availability: "not-on-sale",
  },
  {
    id: "personalised-review",
    name: "Personalised job offer review",
    priceInr: REPORT_PRICES_INR.personalisedReview,
    priceLabel: `₹${REPORT_PRICES_INR.personalisedReview}`,
    description: "A written review of the offers you share, booked and paid on Topmate.",
    availability: "external-service",
  },
  {
    id: "recruiter-pilot",
    name: "Recruiter plan",
    priceInr: REPORT_PRICES_INR.recruiterMonthly,
    priceLabel: `₹${REPORT_PRICES_INR.recruiterMonthly} a month`,
    description: "Candidate-friendly salary breakdowns for recruiting teams.",
    availability: "pilot-only",
  },
  {
    id: "business",
    name: "Business",
    priceInr: null,
    priceLabel: "Custom",
    description: "Integrations and bulk use, scoped case by case.",
    availability: "on-request",
  },
];
