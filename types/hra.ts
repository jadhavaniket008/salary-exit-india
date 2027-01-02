/**
 * HRA exemption (earlier section 10(13A)) — annual amounts in INR.
 */
export type HraInput = {
  /** Basic salary annual */
  basicAnnual: number;
  /** DA forming part of retirement benefits annual (if applicable) */
  dearnessAllowanceAnnual: number;
  /** Actual HRA received annual */
  hraReceivedAnnual: number;
  /** Rent paid annual */
  rentPaidAnnual: number;
  /** True for the eight 50% cities (Rule 279); false for all other places (40%) */
  metroCity: boolean;
  /** Optional city name. When set, it decides the 50% test for the chosen tax year. */
  city?: string;
  /** Default Tax Year 2026-27. Use upToAy2026_27 for the earlier four-city list. */
  taxYear?: import("@/lib/config/hra").HraTaxYear;
};

export type HraOutput = {
  /** Minimum of the three statutory tests */
  exemptionAnnual: number;
  /** rentPaid - 10% of (basic + DA) */
  testRentMinus10Percent: number;
  /** 50% or 40% of (basic + DA) */
  testSalaryPercentCap: number;
  warnings: string[];
};
