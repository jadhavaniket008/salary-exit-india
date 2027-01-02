/**
 * Professional tax — salaried schedules verified from official state sources
 * on 1 January 2027. Constitutional cap: ₹2,500 a year (Art. 276(2)).
 *
 * Unlisted states are not modelled: the calculator must not treat them as ₹0.
 * West Bengal April–September 2026 used the previous schedule; that previous
 * table was not captured from a primary gazette in this pass, so a full Tax
 * Year 2026-27 annual total for West Bengal is not computed automatically.
 */

export type ProfessionalTaxPlaceholder = {
  stateCode: string;
  /** Rough annual PT for a mid-senior salaried employee (INR) */
  annualEstimate: number;
  notes: string;
};

/** Default for tools that still take a typed annual amount: Maharashtra top slab. */
export const PROFESSIONAL_TAX_PLACEHOLDER_MAHARASHTRA: ProfessionalTaxPlaceholder = {
  stateCode: "MH",
  annualEstimate: 2_500,
  notes:
    "Maharashtra Profession Tax Act 1975 Schedule I, from 1 April 2023: monthly salary above ₹10,000 for men, or above ₹25,000 for women, is ₹200 a month except February ₹300 (₹2,500 a year). Lower slabs and gender differences are computed in computeProfessionalTax.",
};

export const DEFAULT_PROFESSIONAL_TAX_ANNUAL_ESTIMATE =
  PROFESSIONAL_TAX_PLACEHOLDER_MAHARASHTRA.annualEstimate;

export const PROFESSIONAL_TAX_ANNUAL_CAP = 2_500;

export type ProfessionalTaxStateCode =
  | "MH"
  | "KA"
  | "WB"
  | "TG"
  | "TN-CHN"
  | "HR"
  | "OTHER";

export type ProfessionalTaxGender = "male" | "female" | "unspecified";

export type ProfessionalTaxStateInfo = {
  code: ProfessionalTaxStateCode;
  label: string;
  modelled: boolean;
  notes: string;
};

export const PROFESSIONAL_TAX_STATES: readonly ProfessionalTaxStateInfo[] = [
  {
    code: "MH",
    label: "Maharashtra",
    modelled: true,
    notes: "Gender-specific slabs from 1 April 2023. February is ₹300 in the top slab.",
  },
  {
    code: "KA",
    label: "Karnataka",
    modelled: true,
    notes: "Nil below ₹25,000 a month. From 1 April 2025: ₹200 except February ₹300.",
  },
  {
    code: "WB",
    label: "West Bengal",
    modelled: true,
    notes:
      "From 1 October 2026: monthly slabs up to ₹208. April–September 2026 used a previous schedule that is not auto-totalled here.",
  },
  {
    code: "TG",
    label: "Telangana",
    modelled: true,
    notes: "Monthly: nil up to ₹15,000; ₹150 from ₹15,001 to ₹20,000; ₹200 above ₹20,000.",
  },
  {
    code: "TN-CHN",
    label: "Tamil Nadu (Chennai Corporation)",
    modelled: true,
    notes: "Half-yearly slabs. Other Tamil Nadu local bodies may differ.",
  },
  {
    code: "HR",
    label: "Haryana",
    modelled: true,
    notes: "Haryana does not levy professional tax (Excise and Taxation memo 1657/ST-1, 8 July 2019).",
  },
  {
    code: "OTHER",
    label: "Other state / not listed",
    modelled: false,
    notes: "Enter the professional tax from your payslip. Unlisted states are not treated as zero.",
  },
];
