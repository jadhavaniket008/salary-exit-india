/**
 * Distinct earnings measures. Comparisons are allowed only when the measures match.
 */

export const EARNINGS_MEASURES = [
  "monthly-reported-earnings",
  "annual-gross-salary",
  "fixed-salary",
  "annual-total-compensation",
  "tax-return-salary-income",
  "monthly-take-home",
  "monthly-employee-earnings-ilostat",
  "salaryexit-contributor-bands",
] as const;

export type EarningsMeasure = (typeof EARNINGS_MEASURES)[number];

export const MEASURE_LABELS: Record<EarningsMeasure, string> = {
  "monthly-reported-earnings": "Monthly reported earnings",
  "annual-gross-salary": "Annual gross salary",
  "fixed-salary": "Fixed salary",
  "annual-total-compensation": "Annual total compensation",
  "tax-return-salary-income": "Salary income reported in tax returns",
  "monthly-take-home": "Monthly take-home",
  "monthly-employee-earnings-ilostat": "ILOSTAT employee monthly earnings",
  "salaryexit-contributor-bands": "SalaryExit contributor salary bands",
};

export function measuresCompatible(left: EarningsMeasure, right: EarningsMeasure): boolean {
  return left === right;
}

export function incompatibleMeasureMessage(user: EarningsMeasure, reference: EarningsMeasure): string {
  return `These figures use different measures: ${MEASURE_LABELS[user]} and ${MEASURE_LABELS[reference]}. SalaryExit does not compare them as if they were the same.`;
}
