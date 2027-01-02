/**
 * HRA exemption: Income-tax Act, 2025 Schedule III Table Sl. 11 (earlier section 10(13A))
 * with Rule 279 of the Income-tax Rules, 2026 (G.S.R. 198(E), 20 March 2026).
 * 50% of salary for Mumbai, Kolkata, Delhi, Chennai, Hyderabad, Pune, Ahmedabad and
 * Bengaluru from Tax Year 2026-27; 40% elsewhere.
 *
 * Up to AY 2026-27 the Income-tax Rules, 1962 rule 2A listed only Mumbai, Kolkata,
 * Delhi and Chennai for the 50% cap.
 */

export type HraAssumptions = {
  metroPercentOfSalary: number;
  nonMetroPercentOfSalary: number;
  /** "Salary" for HRA = Basic + DA (if DA is part of retirement benefits) */
  rentMinusPercentOfSalary: number;
};

export const DEFAULT_HRA_ASSUMPTIONS: HraAssumptions = {
  metroPercentOfSalary: 0.5,
  nonMetroPercentOfSalary: 0.4,
  rentMinusPercentOfSalary: 0.1,
};

export type HraTaxYear = "ty2026_27" | "upToAy2026_27";

export const HRA_FIFTY_PERCENT_CITIES: Record<HraTaxYear, readonly string[]> = {
  ty2026_27: [
    "mumbai",
    "delhi",
    "kolkata",
    "chennai",
    "hyderabad",
    "pune",
    "ahmedabad",
    "bengaluru",
  ],
  upToAy2026_27: ["mumbai", "delhi", "kolkata", "chennai"],
};

export function isHraFiftyPercentCity(city: string, taxYear: HraTaxYear): boolean {
  const key = city.trim().toLowerCase().replace(/\s+/g, "");
  const aliases: Record<string, string> = {
    bombay: "mumbai",
    madras: "chennai",
    calcutta: "kolkata",
    bangalore: "bengaluru",
    bangaluru: "bengaluru",
  };
  const normalised = aliases[key] ?? key;
  return HRA_FIFTY_PERCENT_CITIES[taxYear].includes(normalised);
}
