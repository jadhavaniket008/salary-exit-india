/**
 * Salary / CTC inputs and outputs for in-hand and breakdown calculators.
 */

export type TaxRegime = "old" | "new";

export type SalaryInput = {
  /** Annual gross salary (before employee deductions), in INR */
  annualGrossSalary: number;
  /** Employee PF + VPF (annual), in INR — used for 80C cap logic when regime is old */
  employeePfAnnual?: number;
  /** Other Chapter VI-A (annual), old regime only — optional rough bucket */
  otherChapterVIADeductionsAnnual?: number;
  /** HRA exemption (annual), old regime — pre-computed from HRA calculator */
  hraExemptionAnnual?: number;
  /** State professional tax (annual) — user-provided or from config */
  professionalTaxAnnual: number;
  regime: TaxRegime;
  metroCity: boolean;
  /** Resident age band for old-regime slabs. Default under 60. */
  ageBand?: import("@/lib/config/financial-year").ResidentAgeBand;
};

export type SalaryBreakdownLine = {
  label: string;
  amountAnnual: number;
  amountMonthly: number;
};

export type SalaryOutput = {
  annualGrossSalary: number;
  standardDeductionAnnual: number;
  taxableIncomeAnnual: number;
  /** Income tax after Section 87A rebate, before health & education cess */
  estimatedIncomeTaxAnnual: number;
  cessAnnual: number;
  totalTaxAnnual: number;
  employeePfAnnual: number;
  professionalTaxAnnual: number;
  /** Monthly cash in hand after PF, PT, and monthly TDS accrual */
  estimatedInHandMonthly: number;
  /** Annual net after tax, PF, PT */
  estimatedNetAnnual: number;
  /** Optional line items for UI tables */
  breakdownLines?: SalaryBreakdownLine[];
  warnings: string[];
};

export type CtcToInHandInput = {
  /**
   * Default (`current-annualized`): take-home uses current monthly PF cash;
   * old-regime tax uses Tax Year / FY 2026–27 projected PF when Basic+DA is supplied.
   * `fy-2026-27`: monthly line is the Tax Year average, not current payroll.
   */
  pfProjectionBasis?: import("@/lib/config/pf").PfProjectionBasis;
  /** Annual gross (or interpreted gross after CTC adjustments) */
  annualGrossSalary: number;
  /** Explicit annual employee PF override (wins for both cash monthly ÷12 and old-regime tax) */
  employeePfAnnual?: number;
  /** Basic + DA annual for PF wage base (optional) */
  basicAndDaAnnual?: number;
  regime: TaxRegime;
  metroCity: boolean;
  /** Professional tax per year (state-specific; user-provided or from config) */
  professionalTaxAnnual: number;
  /** Resident age band for old-regime slabs. Default under 60. */
  ageBand?: import("@/lib/config/financial-year").ResidentAgeBand;
};

export type CtcToInHandOutput = {
  grossMonthly: number;
  employeePfMonthly: number;
  professionalTaxMonthly: number;
  tdsMonthly: number;
  inHandMonthly: number;
  annualGrossSalary: number;
  estimatedTotalTaxAnnual: number;
  warnings: string[];
};

/** Inputs for decomposing an offer-letter CTC into its gross-salary basis. */
export type CtcDecomposeInput = {
  /** Annual CTC as stated in the offer letter */
  annualCtc: number;
  /** Employer's PF contribution (annual) — a company cost, not employee income */
  employerPfAnnual?: number;
  /** Gratuity accrual (annual) — a company cost, not employee income */
  gratuityAnnual?: number;
  /** Insurance premiums and other non-cash benefits (annual) */
  insuranceAndBenefitsAnnual?: number;
};

export type CtcDecomposeOutput = {
  annualCtc: number;
  /** Sum of employer PF + gratuity + insurance/benefits */
  employerSideCostsAnnual: number;
  /** CTC minus employer-side costs — the taxable gross basis */
  annualGrossSalary: number;
};
