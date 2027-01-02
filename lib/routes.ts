/**
 * Central route path constants for SalaryExit India.
 * Use these for links, breadcrumbs, and canonical URLs.
 */
export const ROUTES = {
  home: "/",
  calculators: "/calculators",
  about: "/about",
  contact: "/contact",
  privacyPolicy: "/privacy-policy",
  terms: "/terms",
  disclaimer: "/disclaimer",
  /** How calculations work (methodology) */
  methodology: "/methodology",
  /** Content hubs */
  salaryGuides: "/salary-guides",
  taxGuides: "/tax-guides",
  jobSwitchGuides: "/job-switch-guides",
  salaryCalculator: "/salary-calculator",
  /** CTC + rent + lifestyle → in-hand vs modeled spend (decision assistant) */
  salaryRealityCheck: "/salary-reality-check",
  ctcToInHandCalculator: "/ctc-to-in-hand-calculator",
  oldVsNewTaxRegimeCalculator: "/old-vs-new-tax-regime-calculator",
  hraCalculator: "/hra-calculator",
  gratuityCalculator: "/gratuity-calculator",
  leaveEncashmentCalculator: "/leave-encashment-calculator",
  noticePeriodBuyoutCalculator: "/notice-period-buyout-calculator",
  finalSettlementCalculator: "/final-settlement-calculator",
  offerComparisonCalculator: "/offer-comparison-calculator",
  salaryHikeCalculator: "/salary-hike-calculator",
  epfCalculator: "/epf-calculator",
  reverseSalaryCalculator: "/reverse-salary-calculator",
  forBusinesses: "/for-businesses",
  /** SalaryExit 2.0 tools — metadata lives in lib/tools/registry.ts */
  salaryCityComparison: "/salary-city-comparison-calculator",
  jobSwitchTaxCalculator: "/job-switch-tax-calculator",
  salaryBenchmark: "/salary-benchmark-india",
  payslipAnalyser: "/payslip-analyser",
  resignationCalculator: "/resignation-calculator",
  challenge: "/challenge",
  salaryWrapped: "/salary-wrapped",
  salaryWrapped2026: "/salary-wrapped/2026",
  salaryUpdates: "/salary-updates",
  previousEmployerDeclaration: "/salary-updates/previous-employer-declaration-form-122",
  investmentProofChecklist: "/salary-updates/investment-proof-form-124",
  labourCodeSalaryCalculator: "/labour-code-salary-calculator",
  budgetSalaryCalculator: "/budget-2027-salary-calculator",
  salaryStructureOptimiser: "/salary-structure-optimiser",
  esopRsuCalculator: "/esop-rsu-calculator",
  governmentSalary: "/government-salary",
  salaryNegotiation: "/salary-negotiation",
  salaryReports: "/salary-reports",
  recruiterDemo: "/for-businesses/recruiter-demo",
  apiDocs: "/for-businesses/api",
  form16Reconciliation: "/form-16-reconciliation",
  salaryIntelligence: "/salary-intelligence",
  refundPolicy: "/refund-policy",
  /** Flagship linkable data asset — see docs/growth/link-earning-offers.md */
  inHandSalaryModelReport: "/reports/india-in-hand-salary-model-2026",
  /** Ungated fictional deliverable preview; intentionally noindexed. */
  offerReviewSampleReport: "/reports/job-offer-review-sample",
  inHandSalaryTableEmbed: "/embed/in-hand-salary-table",
  /** Paid report checkout; noindexed and kept out of the sitemap. */
  checkout: "/checkout",
  checkoutOrder: "/checkout/order",
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];

export type CalculatorSlug =
  | "salary"
  | "salaryRealityCheck"
  | "ctcToInHand"
  | "taxRegime"
  | "hra"
  | "gratuity"
  | "leaveEncashment"
  | "noticeBuyout"
  | "finalSettlement"
  | "offerComparison"
  | "salaryHike"
  | "epf"
  | "reverseSalary";

/** Config-driven LPA / salary-enough SEO pages — canonical paths. */
export {
  LPA_ROUTE_PREFIX,
  SALARY_ENOUGH_ROUTE_PREFIX,
  lpaLandingPath,
  salaryEnoughPath,
} from "./routes/landing-routes";
