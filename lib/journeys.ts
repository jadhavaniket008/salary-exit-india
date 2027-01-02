/**
 * User journeys: the single source for how calculators, tools and guides are
 * grouped on the homepage, directory, header, footer, search and next-step blocks.
 *
 * Client calculators import this module, so keep it lean: paths and short labels
 * only. Descriptions come from the registries on the server.
 */

import { ROUTES } from "@/lib/routes";

export type JourneyId =
  | "understand-salary"
  | "better-hike"
  | "compare-offers"
  | "change-jobs"
  | "plan-taxes"
  | "understand-payslip"
  | "plan-resignation"
  | "government-salary";

export type JourneyStep = {
  href: string;
  label: string;
  /** For employers and recruiters: listed in the directory, never suggested as a next step. */
  business?: true;
};

export type Journey = {
  /** Also the anchor id on the calculator directory. */
  id: JourneyId;
  title: string;
  summary: string;
  steps: readonly JourneyStep[];
};

const step = (href: string, label: string): JourneyStep => ({ href, label });

export const JOURNEYS: readonly Journey[] = [
  {
    id: "understand-salary",
    title: "Understand my salary",
    summary: "CTC to monthly in-hand",
    steps: [
      step(ROUTES.ctcToInHandCalculator, "Turn CTC into monthly in-hand"),
      step(ROUTES.salaryCalculator, "See the salary and tax breakdown"),
      step(ROUTES.salaryRealityCheck, "Check what is left after rent"),
      step(ROUTES.salaryStructureOptimiser, "Compare salary structures"),
      step(ROUTES.salaryWrapped2026, "Sum up your 2026 salary"),
      step(ROUTES.salaryWrapped, "Read how Salary Wrapped works"),
    ],
  },
  {
    id: "better-hike",
    title: "Get a better hike",
    summary: "Real hike and what to ask",
    steps: [
      step(ROUTES.salaryHikeCalculator, "Check your real hike"),
      step(ROUTES.reverseSalaryCalculator, "Find the CTC for a target in-hand"),
      step(ROUTES.salaryNegotiation, "Prepare your negotiation"),
      step(ROUTES.salaryBenchmark, "Check pay against a range you trust"),
    ],
  },
  {
    id: "compare-offers",
    title: "Compare job offers",
    summary: "In-hand, city and variable pay",
    steps: [
      step(ROUTES.offerComparisonCalculator, "Compare two offers"),
      step(ROUTES.salaryCityComparison, "Compare salary across two cities"),
      step(ROUTES.challenge, "Try the which-offer-wins challenge"),
      step(ROUTES.salaryReports, "Preview sample salary reports"),
      { href: ROUTES.recruiterDemo, label: "Explain an offer (recruiter demo)", business: true },
    ],
  },
  {
    id: "change-jobs",
    title: "Change jobs",
    summary: "Notice, settlement and two-employer tax",
    steps: [
      step(ROUTES.noticePeriodBuyoutCalculator, "Estimate a notice period buyout"),
      step(ROUTES.finalSettlementCalculator, "Estimate your final settlement"),
      step(ROUTES.jobSwitchTaxCalculator, "Check tax across two employers"),
      step(ROUTES.form16Reconciliation, "Reconcile Form 130 or Form 16"),
      step(ROUTES.previousEmployerDeclaration, "Fill the Form 122 checklist"),
    ],
  },
  {
    id: "plan-taxes",
    title: "Plan my taxes",
    summary: "Regime, HRA, proofs and updates",
    steps: [
      step(ROUTES.oldVsNewTaxRegimeCalculator, "Compare old and new tax regimes"),
      step(ROUTES.hraCalculator, "Work out HRA exemption"),
      step(ROUTES.investmentProofChecklist, "Prepare Form 124 proofs"),
      step(ROUTES.salaryUpdates, "See salary and tax updates"),
      step(ROUTES.esopRsuCalculator, "Estimate ESOP or RSU tax"),
      step(ROUTES.budgetSalaryCalculator, "Try Budget 2027 scenarios"),
      step(ROUTES.salaryStructureOptimiser, "Compare salary structures"),
    ],
  },
  {
    id: "understand-payslip",
    title: "Understand my payslip",
    summary: "Deductions, PF and wage rules",
    steps: [
      step(ROUTES.payslipAnalyser, "Analyse your payslip"),
      step(ROUTES.epfCalculator, "Check EPF contributions"),
      step(ROUTES.labourCodeSalaryCalculator, "Test the labour code wage rule"),
      step(ROUTES.ctcToInHandCalculator, "Turn CTC into monthly in-hand"),
    ],
  },
  {
    id: "plan-resignation",
    title: "Plan my resignation",
    summary: "Runway, dues and gratuity",
    steps: [
      step(ROUTES.resignationCalculator, "Check your resignation runway"),
      step(ROUTES.noticePeriodBuyoutCalculator, "Estimate a notice period buyout"),
      step(ROUTES.leaveEncashmentCalculator, "Estimate leave encashment"),
      step(ROUTES.gratuityCalculator, "Estimate gratuity"),
      step(ROUTES.finalSettlementCalculator, "Estimate your final settlement"),
    ],
  },
  {
    id: "government-salary",
    title: "Government salary",
    summary: "Pay matrix, DA and HRA",
    steps: [
      step(ROUTES.governmentSalary, "Calculate central government salary"),
      step(ROUTES.salaryUpdates, "See salary and tax updates"),
      step(ROUTES.oldVsNewTaxRegimeCalculator, "Compare old and new tax regimes"),
    ],
  },
];

/** Where the plain journey order would suggest an unrelated page next. */
const NEXT_OVERRIDES: Record<string, readonly string[]> = {
  [ROUTES.salaryStructureOptimiser]: [ROUTES.ctcToInHandCalculator, ROUTES.oldVsNewTaxRegimeCalculator],
  [ROUTES.salaryWrapped2026]: [ROUTES.salaryHikeCalculator, ROUTES.resignationCalculator],
  [ROUTES.salaryWrapped]: [ROUTES.salaryWrapped2026, ROUTES.salaryHikeCalculator],
};

const salaryGuide = (segment: string) => `${ROUTES.salaryGuides}/${segment}`;
const taxGuide = (segment: string) => `${ROUTES.taxGuides}/${segment}`;
const jobGuide = (segment: string) => `${ROUTES.jobSwitchGuides}/${segment}`;

const guide = (journey: JourneyId, ...next: string[]) => ({ journey, next });

/** Each guide article's journey and the two tools that answer its next question. */
export const GUIDE_JOURNEYS: Record<string, { journey: JourneyId; next: readonly string[] }> = {
  [salaryGuide("salary-structure-in-india")]: guide("understand-salary", ROUTES.payslipAnalyser, ROUTES.salaryStructureOptimiser),
  [salaryGuide("what-affects-in-hand-salary")]: guide("understand-salary", ROUTES.payslipAnalyser, ROUTES.salaryStructureOptimiser),
  [salaryGuide("what-reduces-your-in-hand-salary")]: guide("understand-payslip", ROUTES.payslipAnalyser, ROUTES.epfCalculator),
  [salaryGuide("how-to-judge-if-a-salary-is-good-in-india")]: guide("understand-salary", ROUTES.salaryBenchmark, ROUTES.salaryCityComparison),
  [salaryGuide("how-rent-changes-your-monthly-savings")]: guide("understand-salary", ROUTES.salaryRealityCheck, ROUTES.salaryCityComparison),
  [salaryGuide("how-much-salary-you-need-in-bangalore")]: guide("compare-offers", ROUTES.salaryRealityCheck, ROUTES.offerComparisonCalculator),
  [salaryGuide("how-much-salary-you-need-in-pune")]: guide("compare-offers", ROUTES.salaryCityComparison, ROUTES.offerComparisonCalculator),
  [salaryGuide("reverse-salary-calculation-explained")]: guide("better-hike", ROUTES.salaryNegotiation, ROUTES.salaryHikeCalculator),
  [salaryGuide("epf-wage-ceiling-capped-vs-full-basic")]: guide("understand-payslip", ROUTES.payslipAnalyser, ROUTES.labourCodeSalaryCalculator),
  [salaryGuide("pf-withdrawal-rules-explained")]: guide("plan-resignation", ROUTES.resignationCalculator, ROUTES.finalSettlementCalculator),
  [taxGuide("old-vs-new-tax-regime-basics")]: guide("plan-taxes", ROUTES.oldVsNewTaxRegimeCalculator, ROUTES.investmentProofChecklist),
  [taxGuide("how-to-read-form-16")]: guide("change-jobs", ROUTES.form16Reconciliation, ROUTES.jobSwitchTaxCalculator),
  [taxGuide("section-87a-marginal-relief-explained")]: guide("plan-taxes", ROUTES.oldVsNewTaxRegimeCalculator, ROUTES.salaryUpdates),
  [taxGuide("hra-exemption-rules-explained")]: guide("plan-taxes", ROUTES.hraCalculator, ROUTES.investmentProofChecklist),
  [jobGuide("leave-encashment-rules-and-tax")]: guide("plan-resignation", ROUTES.leaveEncashmentCalculator, ROUTES.resignationCalculator),
  [jobGuide("final-settlement-checklist")]: guide("plan-resignation", ROUTES.finalSettlementCalculator, ROUTES.resignationCalculator),
  [jobGuide("how-notice-period-buyout-works")]: guide("change-jobs", ROUTES.noticePeriodBuyoutCalculator, ROUTES.jobSwitchTaxCalculator),
  [jobGuide("what-is-gratuity")]: guide("plan-resignation", ROUTES.gratuityCalculator, ROUTES.resignationCalculator),
  [jobGuide("compare-job-offers-beyond-ctc")]: guide("compare-offers", ROUTES.salaryCityComparison, ROUTES.salaryNegotiation),
};

export function getJourney(id: JourneyId): Journey {
  return JOURNEYS.find((journey) => journey.id === id)!;
}

/** The journey's section on the calculator directory. */
export function journeyPath(id: JourneyId): string {
  return `${ROUTES.calculators}#${id}`;
}

function findStep(href: string): JourneyStep | undefined {
  for (const journey of JOURNEYS) {
    const found = journey.steps.find((s) => s.href === href);
    if (found) return found;
  }
  return undefined;
}

export type NextSteps = { journey: Journey; links: JourneyStep[] };

/** Up to two follow-on steps for a calculator, tool or guide path; null when it is in no journey. */
export function nextStepsFor(path: string): NextSteps | null {
  const forGuide = GUIDE_JOURNEYS[path];
  if (forGuide) {
    return { journey: getJourney(forGuide.journey), links: forGuide.next.map((href) => findStep(href)!) };
  }

  const journey = JOURNEYS.find((j) => j.steps.some((s) => s.href === path));
  if (!journey) return null;
  const index = journey.steps.findIndex((s) => s.href === path);
  if (journey.steps[index].business) return null;

  const override = NEXT_OVERRIDES[path];
  const following = override
    ? override.map((href) => findStep(href)!)
    : [...journey.steps.slice(index + 1), ...journey.steps.slice(0, index)].filter((s) => !s.business);
  return { journey, links: following.slice(0, 2) };
}
