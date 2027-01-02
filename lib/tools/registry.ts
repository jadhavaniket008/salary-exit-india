/**
 * SalaryExit 2.0 tool registry — the single source for path, metadata, sitemap
 * inclusion and cross-links of the tools added after the original 13 calculators
 * (those stay in lib/calculator-registry.ts).
 */

import { ROUTES } from "@/lib/routes";

/** Editorial review date for v2 tool pages (not a claim about the rest of the site). */
export const TOOLS_REVIEWED_ISO = "2026-12-31";
export const TOOLS_REVIEWED_LABEL = "31 December 2026";

export type ToolId =
  | "cityComparison"
  | "jobSwitchTax"
  | "salaryBenchmark"
  | "payslipAnalyser"
  | "resignation"
  | "challenge"
  | "salaryWrapped"
  | "salaryWrapped2026"
  | "salaryUpdates"
  | "previousEmployerDeclaration"
  | "investmentProof"
  | "labourCodeSalary"
  | "budgetSalary"
  | "salaryStructureOptimiser"
  | "esopRsu"
  | "governmentSalary"
  | "salaryNegotiation"
  | "salaryReports"
  | "recruiterDemo"
  | "apiDocs"
  | "form16Reconciliation";

export type ToolDefinition = {
  id: ToolId;
  path: string;
  label: string;
  h1: string;
  intro: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  group: "career" | "tax" | "government" | "intelligence" | "business";
  /** Excluded from the sitemap and marked noindex when false. */
  indexable: boolean;
  related: { href: string; label: string }[];
};

const link = (href: string, label: string) => ({ href, label });

export const TOOL_REGISTRY: Record<ToolId, ToolDefinition> = {
  cityComparison: {
    id: "cityComparison",
    path: ROUTES.salaryCityComparison,
    label: "Salary vs city",
    h1: "Salary vs city comparison calculator",
    intro:
      "What salary do you need in another city to keep your current lifestyle and savings? Enter your own costs for both places.",
    seoTitle: "Salary City Comparison Calculator India",
    seoDescription:
      "Compare two cities or offers on take-home, monthly costs, surplus and relocation cash using your own numbers. Find the CTC needed to keep your savings.",
    keywords: ["salary comparison between cities", "cost of living salary calculator India", "relocation salary calculator", "Pune vs Bangalore salary"],
    group: "career",
    indexable: true,
    related: [
      link(ROUTES.offerComparisonCalculator, "Offer comparison"),
      link(ROUTES.reverseSalaryCalculator, "Required CTC (reverse salary)"),
      link(ROUTES.salaryRealityCheck, "Salary Reality Check"),
      link(ROUTES.salaryHikeCalculator, "Real salary hike"),
    ],
  },
  jobSwitchTax: {
    id: "jobSwitchTax",
    path: ROUTES.jobSwitchTaxCalculator,
    label: "Job switch tax",
    h1: "Job switch tax calculator",
    intro:
      "Changed employers during Tax Year 2026–27? Combine salary and TDS from every employer to see whether tax may be short.",
    seoTitle: "Job Switch Tax Calculator — Two Employers",
    seoDescription:
      "Estimate tax on salary from two or more employers in Tax Year 2026–27, compare TDS deducted with combined liability and prepare payroll details.",
    keywords: ["job switch tax calculator", "two employers tax calculator", "TDS shortfall calculator", "previous employer salary declaration", "Form 122", "changed job income tax calculator", "multiple Form 16", "Form 130", "tax shortfall after changing jobs"],
    group: "tax",
    indexable: true,
    related: [
      link(ROUTES.previousEmployerDeclaration, "Form 122 checklist"),
      link(ROUTES.oldVsNewTaxRegimeCalculator, "Old vs new regime"),
      link(ROUTES.finalSettlementCalculator, "Final settlement"),
      link(ROUTES.salaryHikeCalculator, "Real salary hike"),
    ],
  },
  salaryBenchmark: {
    id: "salaryBenchmark",
    path: ROUTES.salaryBenchmark,
    label: "Salary benchmark",
    h1: "Salary benchmark India",
    intro:
      "Compare monthly reported earnings with published PLFS averages, then check a range you trust and whether the offer covers your expenses. Percentiles are not shown.",
    seoTitle: "Salary Benchmark India — Published PLFS Averages",
    seoDescription:
      "Compare monthly earnings with official PLFS averages by location. Differences and multiples only; no invented salary percentile.",
    keywords: ["salary benchmark India", "salary percentile India", "am I underpaid India"],
    group: "intelligence",
    indexable: true,
    related: [
      link(ROUTES.salaryRealityCheck, "Salary Reality Check"),
      link(ROUTES.salaryNegotiation, "Negotiation pack"),
      link(ROUTES.salaryCityComparison, "Salary vs city"),
    ],
  },
  payslipAnalyser: {
    id: "payslipAnalyser",
    path: ROUTES.payslipAnalyser,
    label: "Payslip analyser",
    h1: "Payslip analyser",
    intro:
      "Enter or paste payslip lines to reconcile gross to net, spot changes between months and get questions for HR. Everything stays in your browser.",
    seoTitle: "Payslip Analyser — Understand Deductions",
    seoDescription:
      "Understand Basic, HRA, PF, professional tax and TDS on your payslip, reconcile net pay and compare two months privately in your browser.",
    keywords: ["payslip analyser", "salary slip explanation", "payslip deductions India", "salary slip calculator"],
    group: "career",
    indexable: true,
    related: [
      link(ROUTES.ctcToInHandCalculator, "CTC to in-hand"),
      link(ROUTES.epfCalculator, "EPF calculator"),
      link(ROUTES.salaryCalculator, "Salary breakdown"),
    ],
  },
  resignation: {
    id: "resignation",
    path: ROUTES.resignationCalculator,
    label: "Resignation runway",
    h1: "What if I quit today? Resignation runway calculator",
    intro:
      "See how many months your available cash could cover, with delayed-settlement and higher-expense scenarios. Decision support, not advice.",
    seoTitle: "Resignation Calculator — Financial Runway",
    seoDescription:
      "Plan a career break: estimate runway from savings, settlement and expenses, with stress scenarios and a month-by-month cash-flow view.",
    keywords: ["resignation calculator", "financial runway calculator India", "can I afford to quit my job", "career break planning"],
    group: "career",
    indexable: true,
    related: [
      link(ROUTES.finalSettlementCalculator, "Final settlement"),
      link(ROUTES.leaveEncashmentCalculator, "Leave encashment"),
      link(ROUTES.gratuityCalculator, "Gratuity"),
      link(ROUTES.noticePeriodBuyoutCalculator, "Notice buyout"),
    ],
  },
  challenge: {
    id: "challenge",
    path: ROUTES.challenge,
    label: "Salary challenge",
    h1: "Salary challenge: which offer leaves more?",
    intro:
      "Pick an answer to a fictional scenario, then see the calculation and its assumptions. Edit it and send a friend the challenge.",
    seoTitle: "Salary Challenge — Which Offer Wins?",
    seoDescription:
      "Guess which fictional offer leaves more money, see the worked calculation, then compare your own situation.",
    keywords: ["salary comparison challenge", "which salary is better"],
    group: "career",
    indexable: true,
    related: [
      link(ROUTES.salaryCityComparison, "Salary vs city"),
      link(ROUTES.salaryHikeCalculator, "Real salary hike"),
      link(ROUTES.offerComparisonCalculator, "Offer comparison"),
    ],
  },
  salaryWrapped: {
    id: "salaryWrapped",
    path: ROUTES.salaryWrapped,
    label: "Salary Wrapped",
    h1: "Salary Wrapped",
    intro: "Turn a year of pay, deductions and savings into a private summary you control.",
    seoTitle: "Salary Wrapped — Your Year in Salary",
    seoDescription:
      "Build a private annual salary summary: earnings, take-home, tax, growth, savings and runway. Nothing is uploaded or published.",
    keywords: ["salary wrapped", "annual salary summary"],
    group: "career",
    indexable: true,
    related: [
      link(ROUTES.salaryWrapped2026, "Salary Wrapped 2026"),
      link(ROUTES.salaryHikeCalculator, "Real salary hike"),
      link(ROUTES.resignationCalculator, "Resignation runway"),
    ],
  },
  salaryWrapped2026: {
    id: "salaryWrapped2026",
    path: ROUTES.salaryWrapped2026,
    label: "Salary Wrapped 2026",
    h1: "Salary Wrapped 2026",
    intro:
      "Calendar year January–December 2026. This is not the same as Tax Year 2026–27, which runs April to March.",
    seoTitle: "Salary Wrapped 2026 — Year in Salary",
    seoDescription:
      "Summarise your 2026 salary month by month: take-home, TDS, PF, growth and savings, with anonymous share cards. Stays in your browser.",
    keywords: ["salary wrapped 2026", "my year in salary 2026"],
    group: "career",
    indexable: true,
    related: [
      link(ROUTES.salaryWrapped, "About Salary Wrapped"),
      link(ROUTES.salaryHikeCalculator, "Real salary hike"),
      link(ROUTES.jobSwitchTaxCalculator, "Job switch tax"),
    ],
  },
  salaryUpdates: {
    id: "salaryUpdates",
    path: ROUTES.salaryUpdates,
    label: "Salary & regulatory updates",
    h1: "Salary and regulatory updates",
    intro:
      "What changed for salaried employees, with effective dates, status and official sources.",
    seoTitle: "Salary Updates India — Tax, PF, Labour Code",
    seoDescription:
      "Verified changes affecting Indian salaries: Income-tax Act 2025, new forms, labour codes, EPF ceiling and Budget status, with sources.",
    keywords: ["salary updates India", "Income-tax Act 2025 salary", "Form 122", "Form 124", "EPF ceiling 25000"],
    group: "tax",
    indexable: true,
    related: [
      link(ROUTES.jobSwitchTaxCalculator, "Job switch tax"),
      link(ROUTES.labourCodeSalaryCalculator, "Labour code simulator"),
      link(ROUTES.epfCalculator, "EPF calculator"),
      link(ROUTES.budgetSalaryCalculator, "Budget 2027 calculator"),
    ],
  },
  previousEmployerDeclaration: {
    id: "previousEmployerDeclaration",
    path: ROUTES.previousEmployerDeclaration,
    label: "Form 122 checklist",
    h1: "Previous employer salary declaration (Form 122)",
    intro:
      "Collect what your new employer's payroll needs about income and tax from your previous employer.",
    seoTitle: "Form 122 — Previous Employer Salary",
    seoDescription:
      "Checklist for declaring previous employer salary and TDS to your new employer under the Income-tax Rules, 2026, with earlier Form 12B references.",
    keywords: ["Form 122", "Form 12B", "previous employer salary declaration", "Form 122 salary"],
    group: "tax",
    indexable: true,
    related: [
      link(ROUTES.jobSwitchTaxCalculator, "Job switch tax calculator"),
      link(ROUTES.investmentProofChecklist, "Form 124 checklist"),
    ],
  },
  investmentProof: {
    id: "investmentProof",
    path: ROUTES.investmentProofChecklist,
    label: "Form 124 checklist",
    h1: "Investment proof submission checklist (Form 124)",
    intro:
      "Prepare the claims and evidence your payroll team asks for, by tax regime.",
    seoTitle: "Form 124 Investment Proof Checklist",
    seoDescription:
      "Prepare payroll investment and HRA claims under the Income-tax Rules, 2026: regime-wise checklist with earlier Form 12BB references.",
    keywords: ["Form 124", "Form 12BB", "investment proof submission", "HRA proof checklist"],
    group: "tax",
    indexable: true,
    related: [
      link(ROUTES.oldVsNewTaxRegimeCalculator, "Old vs new regime"),
      link(ROUTES.hraCalculator, "HRA calculator"),
      link(ROUTES.previousEmployerDeclaration, "Form 122 checklist"),
    ],
  },
  labourCodeSalary: {
    id: "labourCodeSalary",
    path: ROUTES.labourCodeSalaryCalculator,
    label: "Labour code simulator",
    h1: "Labour code salary impact simulator",
    intro:
      "Test how the 50% exclusions rule in the wage definition could change the wage base, gratuity and PF for your structure.",
    seoTitle: "Labour Code Salary Calculator — 50% Rule",
    seoDescription:
      "Simulate the labour code wage definition on your salary structure: excluded allowances cap, wage add-back, gratuity and PF sensitivity.",
    keywords: ["labour code salary calculator", "new wage code salary impact", "50 percent wage rule"],
    group: "tax",
    indexable: true,
    related: [
      link(ROUTES.gratuityCalculator, "Gratuity calculator"),
      link(ROUTES.epfCalculator, "EPF calculator"),
      link(ROUTES.salaryStructureOptimiser, "Salary structure comparison"),
    ],
  },
  budgetSalary: {
    id: "budgetSalary",
    path: ROUTES.budgetSalaryCalculator,
    label: "Budget 2027 salary",
    h1: "Budget 2027 salary calculator",
    intro:
      "Union Budget 2027 has not been presented. Compare current tax with your own clearly labelled hypothetical slabs.",
    seoTitle: "Budget 2027 Salary Calculator (Scenarios)",
    seoDescription:
      "Current Tax Year 2026–27 tax versus your own hypothetical Budget 2027 slabs. No announced proposals are shown until officially published.",
    keywords: ["budget 2027 salary calculator", "budget 2027 income tax"],
    group: "tax",
    indexable: true,
    related: [
      link(ROUTES.oldVsNewTaxRegimeCalculator, "Old vs new regime"),
      link(ROUTES.salaryUpdates, "Salary updates"),
    ],
  },
  salaryStructureOptimiser: {
    id: "salaryStructureOptimiser",
    path: ROUTES.salaryStructureOptimiser,
    label: "Salary structure comparison",
    h1: "Salary structure comparison",
    intro:
      "Compare employer-permitted salary structures for take-home, tax and retirement savings.",
    seoTitle: "Salary Structure Optimiser India",
    seoDescription:
      "Compare lawful, employer-permitted salary structures: Basic, HRA, employer NPS and PF choices, with take-home and retirement effects.",
    keywords: ["salary structure calculator", "salary restructuring", "employer NPS take home"],
    group: "tax",
    indexable: true,
    related: [
      link(ROUTES.labourCodeSalaryCalculator, "Labour code simulator"),
      link(ROUTES.ctcToInHandCalculator, "CTC to in-hand"),
      link(ROUTES.hraCalculator, "HRA calculator"),
    ],
  },
  esopRsu: {
    id: "esopRsu",
    path: ROUTES.esopRsuCalculator,
    label: "ESOP & RSU",
    h1: "ESOP and RSU tax calculator",
    intro:
      "Separate the perquisite tax at exercise or vesting from capital gains at sale, and see the cash you need.",
    seoTitle: "ESOP and RSU Tax Calculator India",
    seoDescription:
      "Estimate perquisite tax on ESOP exercise or RSU vesting and capital gains on sale for listed Indian shares, with unsupported cases flagged.",
    keywords: ["ESOP tax calculator India", "RSU tax calculator India"],
    group: "tax",
    indexable: true,
    related: [
      link(ROUTES.salaryCalculator, "Salary breakdown"),
      link(ROUTES.jobSwitchTaxCalculator, "Job switch tax"),
    ],
  },
  governmentSalary: {
    id: "governmentSalary",
    path: ROUTES.governmentSalary,
    label: "Government salary",
    h1: "Central government salary calculator",
    intro:
      "7th Pay Commission pay matrix, DA, HRA and deductions, plus clearly hypothetical 8th Pay Commission scenarios.",
    seoTitle: "Government Salary Calculator — 7th & 8th CPC",
    seoDescription:
      "Central government take-home with 7th CPC pay levels, DA and HRA, and user-set 8th CPC fitment scenarios. Not affiliated with any government body.",
    keywords: ["7th pay commission salary calculator", "8th pay commission calculator", "DA calculator", "pay matrix"],
    group: "government",
    indexable: true,
    related: [
      link(ROUTES.oldVsNewTaxRegimeCalculator, "Old vs new regime"),
      link(ROUTES.gratuityCalculator, "Gratuity calculator"),
    ],
  },
  salaryNegotiation: {
    id: "salaryNegotiation",
    path: ROUTES.salaryNegotiation,
    label: "Negotiation pack",
    h1: "Salary negotiation calculator and pack",
    intro:
      "Work out the number to ask for, then draft an honest counter-offer email and HR checklist.",
    seoTitle: "Salary Negotiation Calculator & Email",
    seoDescription:
      "Find the CTC needed for your target take-home, compare counter-offer structures and copy honest negotiation email templates.",
    keywords: ["salary negotiation email India", "how much hike should I ask", "counter offer calculator"],
    group: "career",
    indexable: true,
    related: [
      link(ROUTES.salaryHikeCalculator, "Real salary hike"),
      link(ROUTES.offerComparisonCalculator, "Offer comparison"),
      link(ROUTES.reverseSalaryCalculator, "Required CTC"),
    ],
  },
  salaryReports: {
    id: "salaryReports",
    path: ROUTES.salaryReports,
    label: "Sample reports",
    h1: "Salary reports",
    intro:
      "Preview the detailed reports with fictional data. Paid checkout is not open yet.",
    seoTitle: "Sample Salary Reports",
    seoDescription:
      "See sample salary, offer and resignation reports built from fictional data. Core calculators remain free.",
    keywords: ["salary report", "job offer comparison report"],
    group: "business",
    indexable: true,
    related: [
      link(ROUTES.offerComparisonCalculator, "Offer comparison"),
      link(ROUTES.salaryNegotiation, "Negotiation pack"),
    ],
  },
  recruiterDemo: {
    id: "recruiterDemo",
    path: ROUTES.recruiterDemo,
    label: "Recruiter demo",
    h1: "Recruiter salary breakdown demo",
    intro:
      "Create a candidate-friendly offer explanation and run a CSV of fictional offers in your browser.",
    seoTitle: "Recruiter Salary Breakdown Demo",
    seoDescription:
      "Demo: explain offers to candidates with a transparent salary breakdown, bulk CSV calculation and printable summaries. No data leaves your browser.",
    keywords: ["salary breakup generator for HR", "offer letter salary breakdown"],
    group: "business",
    indexable: true,
    related: [
      link(ROUTES.forBusinesses, "For businesses"),
      link(ROUTES.apiDocs, "API documentation"),
    ],
  },
  apiDocs: {
    id: "apiDocs",
    path: ROUTES.apiDocs,
    label: "Calculator API",
    h1: "Calculator API (pilot)",
    intro: "Contract for the pilot salary calculation API. Access is issued manually and is not self-serve.",
    seoTitle: "Salary Calculator API — Pilot Docs",
    seoDescription: "Request and response contract for the SalaryExit pilot salary calculation API.",
    keywords: ["salary calculator API India"],
    group: "business",
    indexable: false,
    related: [
      link(ROUTES.forBusinesses, "For businesses"),
      link(ROUTES.recruiterDemo, "Recruiter demo"),
    ],
  },
  form16Reconciliation: {
    id: "form16Reconciliation",
    path: ROUTES.form16Reconciliation,
    label: "Form 16 / 130 check",
    h1: "Form 130 (Form 16) reconciliation",
    intro:
      "Check your salary TDS certificate against your payslips and any previous employer, line by line, and see what to ask payroll.",
    seoTitle: "Form 16 / Form 130 Reconciliation Tool",
    seoDescription:
      "Match Form 130 or Form 16 with your payslips and previous employer: salary, deductions, taxable income, tax and TDS. Runs in your browser.",
    keywords: ["Form 16 reconciliation", "Form 130", "Form 16 mismatch", "Form 16 vs salary slip", "two Form 16 tax calculation", "TDS mismatch"],
    group: "tax",
    indexable: true,
    related: [
      link(`${ROUTES.taxGuides}/how-to-read-form-16`, "Guide: how to read Form 16"),
      link(ROUTES.jobSwitchTaxCalculator, "Job switch tax"),
      link(ROUTES.payslipAnalyser, "Payslip analyser"),
      link(ROUTES.hraCalculator, "HRA calculator"),
      link(ROUTES.previousEmployerDeclaration, "Form 122 checklist"),
    ],
  },
};

export function getTool(id: ToolId): ToolDefinition {
  return TOOL_REGISTRY[id];
}
