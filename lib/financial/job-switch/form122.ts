/**
 * Fill-in worksheet modelled on the particulars of Form 122 (FORM-122-2627,
 * rule 204(1), s.392(4)(a)). It is not the official form. PAN and TAN are never
 * collected: the printout leaves blank lines for them.
 */

import { formatInr } from "@/lib/format-inr";
import { parseAmount } from "@/lib/financial/money";
import { isInTaxYear, isRealDate, TAX_YEAR_LABEL } from "@/lib/financial/job-switch/tax-year";

export const FORM122_NOTICE =
  "PERSONAL WORKSHEET — NOT THE OFFICIAL FORM 122. Copy these particulars into the official form or your employer’s payroll system.";

export type Form122Employer = {
  name: string;
  from: string;
  to: string;
  /** Salary excluding allowances and perquisites. */
  salary: string;
  allowances: string;
  perquisites: string;
  section123: string;
  tds: string;
};

export type Form122Draft = {
  residentialStatus: "" | "Resident" | "Non-resident" | "Resident but not ordinarily resident";
  employers: Form122Employer[];
  houseLoss: string;
  otherIncomeNature: string;
  otherIncome: string;
  otherTds: string;
  tcs: string;
};

export function emptyForm122Employer(): Form122Employer {
  return { name: "", from: "", to: "", salary: "", allowances: "", perquisites: "", section123: "", tds: "" };
}

export const EMPTY_FORM122: Form122Draft = {
  residentialStatus: "",
  employers: [emptyForm122Employer()],
  houseLoss: "",
  otherIncomeNature: "",
  otherIncome: "",
  otherTds: "",
  tcs: "",
};

export const EXAMPLE_FORM122: Form122Draft = {
  ...EMPTY_FORM122,
  residentialStatus: "Resident",
  employers: [
    {
      name: "Illustrative Employer Ltd",
      from: "2026-04-01",
      to: "2026-08-31",
      salary: "400000",
      allowances: "100000",
      perquisites: "0",
      section123: "30000",
      tds: "0",
    },
  ],
};

export function form122Errors(draft: Form122Draft): Record<string, string> {
  const errors: Record<string, string> = {};
  const check = (field: string, raw: string, label: string) => {
    const parsed = parseAmount(raw, { label, fallback: 0 });
    if (!parsed.ok) errors[field] = parsed.error;
  };
  draft.employers.forEach((e, i) => {
    for (const [key, label] of [
      ["salary", "Salary"],
      ["allowances", "Taxable allowances"],
      ["perquisites", "Perquisites"],
      ["section123", "Section 123 amount"],
      ["tds", "TDS"],
    ] as const) {
      check(`emp-${i}-${key}`, e[key], label);
    }
    for (const key of ["from", "to"] as const) {
      const value = e[key];
      if (value && !(isRealDate(value) && isInTaxYear(value))) {
        errors[`emp-${i}-${key}`] = "Use a date between 1 April 2026 and 31 March 2027.";
      }
    }
    if (e.from && e.to && e.to < e.from) errors[`emp-${i}-to`] = "The end date is before the start date.";
  });
  check("houseLoss", draft.houseLoss, "House property loss");
  check("otherIncome", draft.otherIncome, "Other income");
  check("otherTds", draft.otherTds, "TDS on other income");
  check("tcs", draft.tcs, "TCS");
  return errors;
}

const BLANK = "______________________";

function money(raw: string): string {
  if (raw.trim() === "") return BLANK;
  const parsed = parseAmount(raw, { label: "Amount", fallback: 0 });
  return parsed.ok ? formatInr(parsed.value) : BLANK;
}

export function form122Total(e: Form122Employer): number {
  return [e.salary, e.allowances, e.perquisites].reduce((sum, raw) => {
    const parsed = parseAmount(raw, { label: "Amount", fallback: 0 });
    return parsed.ok ? sum + parsed.value : sum;
  }, 0);
}

export function buildForm122Text(draft: Form122Draft): string {
  const lines = [
    `Previous employer declaration worksheet — ${TAX_YEAR_LABEL}`,
    FORM122_NOTICE,
    "",
    "Part A: your particulars (write these on the official form)",
    `Name: ${BLANK}`,
    `Address: ${BLANK}`,
    `PAN: ${BLANK}`,
    `Residential status: ${draft.residentialStatus || BLANK}`,
    `Tax Year: 2026-27`,
    "",
    "Part B: salary from other employer(s) in the same Tax Year",
  ];
  draft.employers.forEach((e, i) => {
    lines.push(
      "",
      `Other employer ${i + 1}`,
      `Name: ${e.name.trim() || BLANK}`,
      `PAN of employer: ${BLANK}`,
      `TAN of employer: ${BLANK}`,
      `Period of employment: ${e.from || BLANK} to ${e.to || BLANK}`,
      `Salary excluding allowances and perquisites: ${money(e.salary)}`,
      `Allowances to the extent taxable: ${money(e.allowances)}`,
      `Perquisites and taxable provident fund accretion: ${money(e.perquisites)}`,
      `Total of the three amounts above: ${formatInr(form122Total(e))}`,
      `Amounts to which section 123 applies (give details): ${money(e.section123)}`,
      `Tax deducted during the year (attach certificate): ${money(e.tds)}`,
    );
  });
  lines.push(
    "",
    "Part C: other particulars (optional)",
    `Loss under Income from house property: ${money(draft.houseLoss)}`,
    `Other income (not a loss), nature: ${draft.otherIncomeNature.trim() || BLANK}`,
    `Other income, amount: ${money(draft.otherIncome)}`,
    `Tax deducted at source on other income: ${money(draft.otherTds)}`,
    `Tax collected at source: ${money(draft.tcs)}`,
    "For TDS and TCS the official form also asks for the section, the deductor’s or collector’s name, address and TAN.",
    "Perquisite values go in the annexure to Part B of the official form.",
    "",
    "Declaration, signature, place and date: sign only the official form.",
  );
  return `${lines.join("\n")}\n`;
}
