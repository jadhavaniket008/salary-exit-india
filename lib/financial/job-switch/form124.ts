/**
 * Claims checklist for Form 124 (FORM-124-2627, rule 205, s.392(5)(b)). It is
 * not the official form and never asks for a PAN.
 */

import { formatInr } from "@/lib/format-inr";
import type { TaxRegime } from "@/types/salary";
import { TAX_YEAR_LABEL } from "@/lib/financial/job-switch/tax-year";

/** TAX-HRA-2627 / Rule 279: cities where the HRA limit is 50% of salary. */
export const HRA_50_PERCENT_CITIES = [
  "Mumbai",
  "Kolkata",
  "Delhi",
  "Chennai",
  "Hyderabad",
  "Pune",
  "Ahmedabad",
  "Bengaluru",
] as const;

/** FORM-124-2627: landlord PAN is needed when rent for the Tax Year is above this. */
export const LANDLORD_PAN_RENT_THRESHOLD = 100_000;

export function landlordPanRequired(annualRent: number): boolean {
  return annualRent > LANDLORD_PAN_RENT_THRESHOLD;
}

export type ClaimId =
  | "hra"
  | "ltc"
  | "homeLoan"
  | "section123"
  | "nps"
  | "health"
  | "educationLoan"
  | "donations"
  | "savingsInterest"
  | "otherChapterVIII";

export type Claim = {
  id: ClaimId;
  label: string;
  limit: string;
  evidence: string[];
};

/** Old-regime claims. Limits carry their register rule ID. */
export const OLD_REGIME_CLAIMS: readonly Claim[] = [
  {
    id: "hra",
    label: "House rent allowance (Schedule III, Table Sl. No. 11)",
    // TAX-HRA-2627
    limit:
      "Exempt amount is the least of HRA received, rent minus 10% of salary, and 50% of salary (eight listed cities) or 40% (elsewhere). Salary means basic plus DA if your terms provide.",
    evidence: ["Rent agreement (annexure A-1)", "Rent receipts or payment proof", "Landlord’s name, address and relationship with you"],
  },
  {
    id: "ltc",
    label: "Leave travel concession (Schedule III, Table Sl. No. 8)",
    // TAX-LTA-2627, TAX-LTA-BLOCK-CURRENT
    limit:
      "Actual travel cost only, within the fare limits of rule 278. Two journeys per four-calendar-year block; we read the current block as 2026–2029.",
    evidence: ["Tickets and boarding passes (annexure A-2)", "Proof of fare paid", "Names of family members who travelled"],
  },
  {
    id: "homeLoan",
    label: "Interest on borrowing for a home (section 22)",
    // TAX-HP-INTEREST-2627
    limit:
      "Self-occupied home: up to ₹2,00,000 where acquired or built within 5 years with the lender’s certificate, otherwise ₹30,000.",
    evidence: ["Loan agreement (annexure A-3)", "Lender’s interest certificate", "Lender’s name and address"],
  },
  {
    id: "section123",
    label: "Section 123 (earlier 80C)",
    // TAX-DED-123-2627
    limit: "Items listed in Schedule XV, up to ₹1,50,000 in total.",
    evidence: ["Premium, contribution, fee or repayment receipts", "Statements showing amounts and dates paid"],
  },
  {
    id: "nps",
    label: "Your own additional NPS contribution, section 124(3)",
    // TAX-DED-124-2627
    limit: "Up to ₹50,000, not the same money claimed under section 123.",
    evidence: ["NPS transaction statement for the Tax Year"],
  },
  {
    id: "health",
    label: "Health insurance, section 126 (earlier 80D)",
    // TAX-DED-126-2627
    limit:
      "₹25,000 for self and family and ₹25,000 for parents; ₹50,000 where a senior citizen is covered. Preventive check-up up to ₹5,000 sits within these limits.",
    evidence: ["Premium receipt showing non-cash payment", "Check-up or medical bills where claimed"],
  },
  {
    id: "educationLoan",
    label: "Higher-education loan interest, section 129",
    limit: "Interest paid, for the first year of paying interest and the seven Tax Years after it.",
    evidence: ["Lender’s interest certificate", "Loan sanction letter"],
  },
  {
    id: "donations",
    label: "Donations, section 133",
    limit: "50% or 100% depending on the recipient, with conditions. Cash above ₹2,000 does not qualify.",
    evidence: ["Donation receipt and recipient’s approval details"],
  },
  {
    id: "savingsInterest",
    label: "Interest on deposits, section 153",
    limit: "Savings-account interest up to ₹10,000 (under 60); up to ₹50,000 on any deposit for senior citizens.",
    evidence: ["Bank or post office interest statement", "The interest also has to be declared as income"],
  },
  {
    id: "otherChapterVIII",
    label: "Other Chapter VIII claims (for example sections 130, 131, 137, 154)",
    limit: "Each has its own conditions; several apply only to loans sanctioned in past years. Check before claiming.",
    evidence: ["Evidence required by that section"],
  },
];

/** TAX-CHVIII-NEW-2627, s.202(2). */
export const NEW_REGIME_NOT_ALLOWED = [
  "House rent allowance exemption",
  "Leave travel concession exemption",
  "Interest on a self-occupied home loan, and setting a house property loss off against salary",
  "Section 123 (earlier 80C), section 126 (earlier 80D) and other Chapter VIII deductions, apart from those listed below",
  "Your own additional NPS contribution under section 124(3)",
  "Professional tax deduction",
] as const;

export const NEW_REGIME_ALLOWED = [
  "Standard deduction of ₹75,000 (no claim or proof needed)",
  "Employer’s NPS contribution, section 124(1) and (2), up to 14% of salary",
  "Government contribution to the Agniveer Corpus Fund, section 125(2)",
] as const;

export type Form124Selection = {
  regime: TaxRegime;
  claims: ClaimId[];
  /** Evidence the user says they have, keyed `claimId:index`. */
  ready: string[];
  /** Rent for the whole Tax Year, or null if not entered. */
  annualRent: number | null;
  /** One of HRA_50_PERCENT_CITIES, "other" or "" when not chosen. */
  city: string;
};

export const NO_PAN_NOTE = "Do not type PAN numbers here. Write them only on the official form or in your employer’s system.";

export function buildForm124Text(selection: Form124Selection): string {
  const lines = [
    `Investment proof checklist — ${TAX_YEAR_LABEL} — ${selection.regime === "old" ? "old" : "new"} regime`,
    "Personal checklist, NOT the official Form 124 (earlier Form 12BB). Not tax advice.",
    "",
  ];
  if (selection.regime === "new") {
    lines.push("Not allowed in the new regime:", ...NEW_REGIME_NOT_ALLOWED.map((x) => `- ${x}`), "");
    lines.push("Still allowed:", ...NEW_REGIME_ALLOWED.map((x) => `- ${x}`), "");
    lines.push("[ ] Confirm with payroll that you are on the new regime for TDS");
    lines.push("[ ] If you changed jobs, give Form 122 to the current employer");
    return `${lines.join("\n")}\n`;
  }

  const chosen = OLD_REGIME_CLAIMS.filter((c) => selection.claims.includes(c.id));
  if (chosen.length === 0) lines.push("No claims selected.");
  for (const claim of chosen) {
    lines.push(claim.label, `  Limit: ${claim.limit}`);
    claim.evidence.forEach((item, i) => {
      lines.push(`  [${selection.ready.includes(`${claim.id}:${i}`) ? "x" : " "}] ${item}`);
    });
    if (claim.id === "hra") {
      if (selection.city) {
        const half = (HRA_50_PERCENT_CITIES as readonly string[]).includes(selection.city);
        lines.push(`  City: ${selection.city === "other" ? "Other city" : selection.city} (${half ? "50%" : "40%"} of salary limit)`);
      }
      if (selection.annualRent !== null) {
        lines.push(
          landlordPanRequired(selection.annualRent)
            ? `  [ ] Landlord’s PAN (rent of ${formatInr(selection.annualRent)} is above ${formatInr(LANDLORD_PAN_RENT_THRESHOLD)} a year)`
            : `  Landlord’s PAN not required for rent of ${formatInr(selection.annualRent)} a year`,
        );
      } else {
        lines.push(`  Landlord’s PAN is needed if rent for the year is above ${formatInr(LANDLORD_PAN_RENT_THRESHOLD)}`);
      }
    }
    if (claim.id === "homeLoan") lines.push("  [ ] Lender’s PAN (the form marks it “if available” for institutions and employers)");
    lines.push("");
  }
  lines.push("[ ] Fill the official Form 124 or your payroll portal and attach the evidence");
  lines.push("[ ] Keep copies of everything you submit");
  return `${lines.join("\n")}\n`;
}
