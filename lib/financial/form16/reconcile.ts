/**
 * Form 130 (earlier Form 16) reconciliation: the salary TDS certificate against
 * the employee's own payslips and previous-employer figures.
 *
 * Row numbers refer to Form No. 130, Part C (Annexure-I), Income-tax Rules, 2026.
 * No row numbers are shown for Form 16.
 *
 * Full-year tax comes from lib/financial/tax/liability (resident, age-band old-regime
 * slabs, slab-rate income only). No interest on unpaid tax is calculated.
 */

import { FY2025_26, FY2026_27, type FinancialYearConfig } from "@/lib/config/financial-year";
import { DEFAULT_TAX_SETTINGS } from "@/lib/config/tax-defaults";
import { formatInr } from "@/lib/format-inr";
import { computeLiabilityOnTaxableIncome, type Liability } from "@/lib/financial/tax/liability";
import type { TaxRegime } from "@/types/salary";

export type CertificateKind = "form130" | "form16";
export type AgeBand = "under60" | "senior" | "superSenior";

/** Differences up to this many rupees are treated as rounding. */
export const TOLERANCE = 10;
/** Constitution, Article 276(2): professional tax ceiling per person per year. */
export const PROFESSIONAL_TAX_ANNUAL_CAP = 2_500;
/** Section 124(3), earlier 80CCD(1B): own additional NPS contribution, old regime. */
export const OWN_NPS_CAP = 50_000;
/** Section 126, earlier 80D: self/family plus senior-citizen parents. */
export const HEALTH_CAP: Record<AgeBand, number> = { under60: 75_000, senior: 100_000, superSenior: 100_000 };
/** Old regime: house property loss that can be set off against other heads. */
export const HOUSE_PROPERTY_SETOFF_CAP = 200_000;

export type CertificateFigures = {
  /** Row 1(d): salary, perquisites and profits in lieu from this employer. */
  grossSalary: number;
  /** Row 1(e): salary from other employer(s) reported on this certificate. */
  previousSalary: number;
  exemptHra: number;
  exemptLta: number;
  exemptOther: number;
  professionalTax: number;
  standardDeduction: number | null;
  /** Rows 4(c) to 4(g): gratuity, pension, leave encashment and similar. */
  otherSalaryDeductions: number;
  salaryIncome: number | null;
  otherIncome: number;
  housePropertyLoss: number;
  section123: number;
  ownNps: number;
  employerNps: number;
  health: number;
  otherChapterViii: number;
  taxableIncome: number | null;
  taxPayable: number | null;
  relief: number;
  /** Row 19: TDS from elsewhere that the employee declared (Form 122). */
  declaredTds: number;
  declaredTcs: number;
  netTaxPayable: number | null;
  /** Part B total: tax deducted by this employer. */
  tdsDeducted: number | null;
};

export type PayslipTotals = {
  gross: number | null;
  reimbursements: number;
  employeePf: number | null;
  professionalTax: number | null;
  employerNps: number | null;
  tds: number | null;
};

export type PreviousEmployer = {
  gross: number;
  exemptions: number;
  otherSalaryDeductions: number;
  professionalTax: number;
  employeePf: number;
  tds: number;
};

export type ReconInput = {
  kind: CertificateKind;
  regime: TaxRegime;
  age: AgeBand;
  certificate: CertificateFigures;
  payslips: PayslipTotals;
  previous: PreviousEmployer | null;
};

export type LineStatus = "match" | "differs" | "unchecked";

export type ReconSection = "Salary" | "Exemptions and salary deductions" | "Chapter VIII deductions" | "Taxable income and tax" | "Tax deducted (TDS)";

export type ReconLine = {
  id: string;
  section: ReconSection;
  label: string;
  /** Form 130 row reference; null for Form 16. */
  row: string | null;
  certificate: number | null;
  compare: number | null;
  compareLabel: string;
  status: LineStatus;
  explanation: string;
  /** Question for payroll. Present only when the line differs. */
  ask: string | null;
};

export type FullYear = {
  salary: number;
  exemptions: number;
  standardDeduction: number;
  professionalTax: number;
  otherSalaryDeductions: number;
  salaryIncome: number;
  otherIncomeNet: number;
  chapterViii: number;
  liability: Liability;
  relief: number;
  taxForYear: number;
  currentTds: number | null;
  previousTds: number;
  otherTdsAndTcs: number;
  /** What this employer would need to have deducted for the year to net to zero. */
  expectedCurrentTds: number;
  /** Positive: still to pay. Negative: deducted in excess. Null: TDS not entered. */
  balance: number | null;
};

export type ReconResult = {
  lines: ReconLine[];
  fullYear: FullYear | null;
  unsupported: string | null;
  warnings: string[];
  counts: Record<LineStatus, number>;
};

export const CERTIFICATE_INFO: Record<CertificateKind, { name: string; period: string; fy: FinancialYearConfig; creditStatement: string; quarterlyStatement: string }> = {
  form130: { name: "Form 130", period: "Tax Year 2026–27", fy: FY2026_27, creditStatement: "Form 168 (Annual Information Statement)", quarterlyStatement: "Form 138" },
  form16: { name: "Form 16", period: "FY 2025–26 (AY 2026–27)", fy: FY2025_26, creditStatement: "Form 26AS and AIS", quarterlyStatement: "Form 24Q" },
};

export function sectionNames(kind: CertificateKind) {
  return kind === "form130"
    ? { pf: "Section 123", ownNps: "Section 124(3)", employerNps: "Section 124(1)(a)", health: "Section 126", rebate: "Section 156", relief: "Section 157", regime: "Section 202", claims: "Form 124 (earlier Form 12BB)", declaration: "Form 122" }
    : { pf: "Section 80C", ownNps: "Section 80CCD(1B)", employerNps: "Section 80CCD(2)", health: "Section 80D", rebate: "Section 87A", relief: "Section 89", regime: "Section 115BAC", claims: "Form 12BB", declaration: "Form 12B" };
}

const money = (value: number) => formatInr(Math.round(value));
const close = (a: number, b: number) => Math.abs(a - b) <= TOLERANCE;

type LineInput = Omit<ReconLine, "status" | "ask" | "explanation" | "row"> & {
  row: string;
  /** Null when the comparison cannot be made. */
  matches: boolean | null;
  whenMatch: string;
  whenDiffers: string;
  whenUnchecked: string;
  ask: string;
};

export function reconcile(input: ReconInput): ReconResult {
  const { kind, regime, age, certificate: cert, payslips, previous } = input;
  const info = CERTIFICATE_INFO[kind];
  const names = sectionNames(kind);
  const fy = info.fy;
  const isNew = regime === "new";
  const stdCap = isNew ? fy.standardDeductionNewRegime : fy.standardDeductionOldRegime;
  const s123Cap = DEFAULT_TAX_SETTINGS.section80CCap;
  const taxUnsupported = false;
  const ageBand = age === "senior" || age === "superSenior" ? age : "under60";
  const lines: ReconLine[] = [];
  const warnings: string[] = [];

  function add({ matches, whenMatch, whenDiffers, whenUnchecked, ask, row, ...line }: LineInput) {
    const status: LineStatus = matches === null ? "unchecked" : matches ? "match" : "differs";
    lines.push({
      ...line,
      row: kind === "form130" ? row : null,
      status,
      explanation: status === "match" ? whenMatch : status === "differs" ? whenDiffers : whenUnchecked,
      ask: status === "differs" ? ask : null,
    });
  }

  // ——— Salary ———
  const paidSalary = payslips.gross === null ? null : Math.max(0, payslips.gross - payslips.reimbursements);
  add({
    id: "gross",
    section: "Salary",
    label: "Gross salary from this employer",
    row: "Row 1(d)",
    certificate: cert.grossSalary,
    compare: paidSalary,
    compareLabel: "Payslips, less reimbursements",
    matches: paidSalary === null ? null : close(cert.grossSalary, paidSalary),
    whenMatch: "Your payslip total agrees with the certificate.",
    whenDiffers:
      paidSalary !== null && cert.grossSalary > paidSalary
        ? "The certificate shows more salary than your payslips. Usual reasons: perquisites valued by the employer, a final settlement or bonus paid outside the payslips you added up, arrears, or employer retiral contributions above ₹7,50,000 taxed as a perquisite."
        : "The certificate shows less salary than your payslips. Usual reasons: reimbursements or exempt items inside your payslip total, a payment reported in a different tax year, or a payslip month counted twice.",
    whenUnchecked: "Enter your payslip gross total to compare.",
    ask: "Please send a component-wise break-up of gross salary, perquisites and profits in lieu, reconciled month by month with my payslips.",
  });

  const looksCombined =
    previous !== null && previous.gross > 0 && cert.previousSalary === 0 && paidSalary !== null &&
    cert.grossSalary >= paidSalary + previous.gross - TOLERANCE;
  if (looksCombined) {
    warnings.push(
      "Gross salary on the certificate looks as if it already includes your previous employer salary. If so, move that part to the previous-salary field, or it is counted twice.",
    );
  }

  if (previous) {
    const netOfExempt = Math.max(0, previous.gross - previous.exemptions);
    const included = cert.previousSalary > 0;
    add({
      id: "previousSalary",
      section: "Salary",
      label: "Salary from previous employer",
      row: "Row 1(e)",
      certificate: cert.previousSalary,
      compare: previous.gross,
      compareLabel: "Previous employer figures",
      matches: close(cert.previousSalary, previous.gross) || (included && close(cert.previousSalary, netOfExempt)),
      whenMatch: "The certificate includes your previous employer salary.",
      whenDiffers: included
        ? "The previous salary on the certificate differs from your previous employer figures. A figure from an older or incomplete declaration is a common reason."
        : `This certificate does not include your previous employer salary. Either it was not declared on ${names.declaration}, or this certificate covers only this employer’s period. Your return must include it, so check the full-year estimate below.`,
      whenUnchecked: "",
      ask: included
        ? "Which previous salary and TDS figures did payroll use, and on what date were they declared?"
        : `Did you receive my previous salary declaration (${names.declaration})? ${kind === "form130" ? "Can you issue Part C covering both employers?" : "Can the certificate be revised to include it?"}`,
    });
  } else if (cert.previousSalary > 0) {
    add({
      id: "previousSalary",
      section: "Salary",
      label: "Salary from previous employer",
      row: "Row 1(e)",
      certificate: cert.previousSalary,
      compare: null,
      compareLabel: "Previous employer figures",
      matches: null,
      whenMatch: "",
      whenDiffers: "",
      whenUnchecked: "Tick “I had another employer” and enter those figures to compare. The full-year estimate uses the certificate amount.",
      ask: "",
    });
  }

  // ——— Exemptions and salary deductions ———
  const certExempt = cert.exemptHra + cert.exemptLta + cert.exemptOther;
  const notAllowedExempt = isNew ? cert.exemptHra + cert.exemptLta : 0;
  add({
    id: "exemptions",
    section: "Exemptions and salary deductions",
    label: "Exempt allowances (HRA, leave travel, other)",
    row: "Row 2(f)",
    certificate: certExempt,
    compare: isNew ? cert.exemptOther : null,
    compareLabel: "Allowed in this regime",
    matches: isNew ? notAllowedExempt <= TOLERANCE : null,
    whenMatch: "No HRA or leave travel exemption is claimed, as expected in the new regime. Other special allowances are accepted as entered.",
    whenDiffers: `HRA and leave travel exemptions are not available in the new regime (${names.regime}). Either the regime or this figure looks wrong.`,
    whenUnchecked: `Exemptions cannot be checked from payslip totals. Compare them with the rent, travel and allowance proofs you gave payroll${kind === "form130" ? "; the HRA calculator gives a second view" : ""}.`,
    ask: "Which regime did you use for my TDS, and how was each exempt amount worked out?",
  });

  const paidPt = payslips.professionalTax;
  const expectedPt = isNew ? 0 : paidPt;
  add({
    id: "professionalTax",
    section: "Exemptions and salary deductions",
    label: "Professional tax (tax on employment)",
    row: "Row 4(a)",
    certificate: cert.professionalTax,
    compare: expectedPt,
    compareLabel: isNew ? "Allowed in the new regime" : "Payslips",
    matches: expectedPt === null ? null : close(cert.professionalTax, expectedPt),
    whenMatch: isNew ? "Not deducted, as expected in the new regime." : "Agrees with your payslips.",
    whenDiffers: isNew
      ? "Professional tax is not deductible in the new regime."
      : "Professional tax paid is deductible in the old regime. The certificate does not agree with what your payslips show as deducted.",
    whenUnchecked: "Enter the professional tax shown on your payslips to compare.",
    ask: "Please reconcile professional tax on the certificate with the amounts deducted in my payslips.",
  });
  const totalPt = (paidPt ?? cert.professionalTax) + (previous?.professionalTax ?? 0);
  if (totalPt > PROFESSIONAL_TAX_ANNUAL_CAP) {
    warnings.push(
      `Professional tax adds up to ${money(totalPt)}. The Constitution limits it to ${money(PROFESSIONAL_TAX_ANNUAL_CAP)} a year per person, so check for double deduction.`,
    );
  }

  const expectedStd = Math.min(stdCap, cert.grossSalary + cert.previousSalary);
  add({
    id: "standardDeduction",
    section: "Exemptions and salary deductions",
    label: "Standard deduction",
    row: "Row 4(b)",
    certificate: cert.standardDeduction,
    compare: expectedStd,
    compareLabel: "Expected, once per year",
    matches: cert.standardDeduction === null ? null : close(cert.standardDeduction, expectedStd),
    whenMatch: previous
      ? "Correct for this certificate. It is allowed only once a year, even if your previous employer also gave it."
      : "Matches the standard deduction for this regime.",
    whenDiffers: `The standard deduction for this regime is ${money(stdCap)} (never more than salary), once per year.`,
    whenUnchecked: "Enter the standard deduction shown on the certificate to compare.",
    ask: "Why is the standard deduction different from the amount for my regime?",
  });

  const salaryDeductions =
    cert.professionalTax + (cert.standardDeduction ?? 0) + cert.otherSalaryDeductions;
  const computedSalaryIncome =
    cert.standardDeduction === null
      ? null
      : Math.max(0, cert.grossSalary - certExempt + cert.previousSalary - salaryDeductions);
  add({
    id: "salaryIncome",
    section: "Taxable income and tax",
    label: "Income under the head “Salaries”",
    row: "Row 6",
    certificate: cert.salaryIncome,
    compare: computedSalaryIncome,
    compareLabel: "Certificate’s own rows added up",
    matches: cert.salaryIncome === null || computedSalaryIncome === null ? null : close(cert.salaryIncome, computedSalaryIncome),
    whenMatch: "Salary, exemptions and deductions on the certificate add up.",
    whenDiffers: "Gross salary, less exemptions and deductions, plus previous salary does not give this figure. Check what you typed first.",
    whenUnchecked: "Enter this figure and the standard deduction to check the addition.",
    ask: "Please show how income under “Salaries” was arrived at; the rows do not add up to it.",
  });

  // ——— Chapter VIII ———
  const pfPaid = payslips.employeePf === null ? null : payslips.employeePf + (cert.previousSalary > 0 ? previous?.employeePf ?? 0 : 0);
  const pfFloor = pfPaid === null ? null : Math.min(s123Cap, pfPaid);
  const s123Over = cert.section123 > s123Cap + TOLERANCE;
  add({
    id: "section123",
    section: "Chapter VIII deductions",
    label: `${names.pf} (provident fund, insurance and similar)`,
    row: "Row 10(a)",
    certificate: cert.section123,
    compare: isNew ? 0 : pfFloor,
    compareLabel: isNew ? "Allowed in the new regime" : "At least your own PF",
    matches: isNew
      ? cert.section123 <= TOLERANCE
      : s123Over ? false : pfFloor === null ? null : cert.section123 >= pfFloor - TOLERANCE,
    whenMatch: isNew ? "Nothing claimed, as expected in the new regime." : "Covers at least your own PF and is within the limit.",
    whenDiffers: isNew
      ? `${names.pf} is not available in the new regime.`
      : s123Over
        ? `The deduction cannot exceed ${money(s123Cap)}.`
        : "The deduction is lower than the PF deducted from your own pay. PF, plus other eligible investments, counts up to the limit.",
    whenUnchecked: "Enter the employee PF total from your payslips to compare.",
    ask: "Please check that my PF contribution and the investment proofs I submitted are all included.",
  });

  add({
    id: "employerNps",
    section: "Chapter VIII deductions",
    label: `Employer NPS contribution (${names.employerNps})`,
    row: "Row 10(c)",
    certificate: cert.employerNps,
    compare: payslips.employerNps,
    compareLabel: "Payslips",
    matches: payslips.employerNps === null ? null : close(cert.employerNps, payslips.employerNps),
    whenMatch: "Agrees with your figures. The percentage-of-salary limit is not checked here.",
    whenDiffers: "The employer NPS deduction differs from the contribution you entered. A percentage-of-Basic-and-DA limit can reduce the deduction below the contribution.",
    whenUnchecked: "Enter the employer NPS total if your employer contributes. The percentage-of-salary limit is not checked here.",
    ask: "Please reconcile employer NPS contributed with the deduction shown, including any percentage limit applied.",
  });

  const otherViii = cert.ownNps + cert.health + cert.otherChapterViii;
  const allowedOtherViii = isNew
    ? 0
    : Math.min(cert.ownNps, OWN_NPS_CAP) + Math.min(cert.health, HEALTH_CAP[age]) + cert.otherChapterViii;
  const otherViiiWithin = otherViii - allowedOtherViii <= TOLERANCE;
  add({
    id: "otherChapterViii",
    section: "Chapter VIII deductions",
    label: "Own NPS, health insurance and other deductions",
    row: "Rows 10(b), 10(d) to 10(k)",
    certificate: otherViii,
    compare: isNew || !otherViiiWithin ? allowedOtherViii : null,
    compareLabel: "Within regime and limits",
    matches: isNew ? otherViiiWithin : !otherViiiWithin ? false : null,
    whenMatch: "Nothing claimed, as expected in the new regime.",
    whenDiffers: isNew
      ? "These deductions are not available in the new regime."
      : `Above the limit: own NPS counts up to ${money(OWN_NPS_CAP)} and health insurance up to ${money(HEALTH_CAP[age])}.`,
    whenUnchecked: `Within the headline limits. Eligibility and proofs are not checked; compare with what you declared on ${names.claims}.`,
    ask: "Which proofs were accepted for each of these deductions?",
  });

  // ——— Taxable income and tax ———
  const chapterViiiEntered = cert.section123 + cert.employerNps + otherViii;
  const row6 = cert.salaryIncome ?? computedSalaryIncome;
  const computedTaxable =
    row6 === null ? null : Math.max(0, row6 + cert.otherIncome - cert.housePropertyLoss - chapterViiiEntered);
  add({
    id: "taxableIncome",
    section: "Taxable income and tax",
    label: "Total taxable income",
    row: "Row 12",
    certificate: cert.taxableIncome,
    compare: computedTaxable,
    compareLabel: "Certificate’s own rows added up",
    matches: cert.taxableIncome === null || computedTaxable === null ? null : close(cert.taxableIncome, computedTaxable),
    whenMatch: "Income under Salaries, other declared income and deductions add up.",
    whenDiffers: "Salaries plus other declared income, less house property loss and Chapter VIII deductions, does not give this figure.",
    whenUnchecked: "Enter total taxable income to check the addition.",
    ask: "Please show how total taxable income was arrived at; the rows do not add up to it.",
  });

  const taxBase = cert.taxableIncome ?? computedTaxable;
  const onCertificateIncome = taxBase === null || taxUnsupported ? null : computeLiabilityOnTaxableIncome(regime, taxBase, fy, ageBand);
  add({
    id: "taxPayable",
    section: "Taxable income and tax",
    label: "Tax payable (after rebate, with surcharge and cess)",
    row: "Row 17",
    certificate: cert.taxPayable,
    compare: onCertificateIncome?.total ?? null,
    compareLabel: "Recalculated on the certificate’s taxable income",
    matches: cert.taxPayable === null || onCertificateIncome === null ? null : close(cert.taxPayable, onCertificateIncome.total),
    whenMatch: "The tax agrees with the slabs, rebate, surcharge and 4% cess for this regime.",
    whenDiffers: `Tax on this taxable income does not match the ${regime === "new" ? "new" : "old"} regime slabs, ${names.rebate} rebate, surcharge and cess. Check the regime selected, and whether income taxed at special rates is included.`,
    whenUnchecked: taxUnsupported
      ? "Old-regime slabs for people aged 60 or above differ and are not calculated here."
      : "Enter tax payable to compare it with a recalculation.",
    ask: "Please share the tax computation: regime, slab tax, rebate, surcharge and cess.",
  });

  const taxOnCertificate = cert.taxPayable ?? onCertificateIncome?.total ?? null;
  const computedNet =
    taxOnCertificate === null ? null : Math.max(0, taxOnCertificate - cert.relief - cert.declaredTds - cert.declaredTcs);
  add({
    id: "netTax",
    section: "Taxable income and tax",
    label: "Net tax payable",
    row: "Row 21",
    certificate: cert.netTaxPayable,
    compare: computedNet,
    compareLabel: "Tax less relief and declared TDS/TCS",
    matches: cert.netTaxPayable === null || computedNet === null ? null : close(cert.netTaxPayable, computedNet),
    whenMatch: "Relief and declared TDS/TCS are subtracted correctly.",
    whenDiffers: `Tax payable less ${names.relief} relief and the TDS and TCS you declared does not give this figure.`,
    whenUnchecked: "Enter net tax payable to check the subtraction.",
    ask: "Please show the relief and declared TDS/TCS adjusted in arriving at net tax payable.",
  });

  // ——— TDS ———
  add({
    id: "tdsPayslips",
    section: "Tax deducted (TDS)",
    label: "TDS deducted by this employer",
    row: "Part B total",
    certificate: cert.tdsDeducted,
    compare: payslips.tds,
    compareLabel: "Payslips",
    matches: cert.tdsDeducted === null || payslips.tds === null ? null : close(cert.tdsDeducted, payslips.tds),
    whenMatch: `Agrees with your payslips. Also confirm the credit appears in ${info.creditStatement}.`,
    whenDiffers:
      cert.tdsDeducted !== null && payslips.tds !== null && cert.tdsDeducted < payslips.tds
        ? `Your payslips show more tax deducted than the certificate reports. You may not get credit for the gap until the employer deposits it and corrects its quarterly statement (${info.quarterlyStatement}).`
        : "The certificate reports more TDS than your payslip total. Tax in a final settlement or a month missing from your total are common reasons.",
    whenUnchecked: "Enter both the certificate TDS total and the payslip TDS total to compare.",
    ask: `Please reconcile TDS month by month with challans, and file a revised ${info.quarterlyStatement} if any deduction is missing.`,
  });

  const netForTds = cert.netTaxPayable ?? computedNet;
  add({
    id: "tdsVsNet",
    section: "Tax deducted (TDS)",
    label: "TDS against the certificate’s net tax",
    row: "Part B and row 21",
    certificate: cert.tdsDeducted,
    compare: netForTds,
    compareLabel: "Net tax payable",
    matches: cert.tdsDeducted === null || netForTds === null ? null : close(cert.tdsDeducted, netForTds),
    whenMatch: "Tax deducted equals the net tax on the certificate.",
    whenDiffers:
      cert.tdsDeducted !== null && netForTds !== null && cert.tdsDeducted < netForTds
        ? "Less tax was deducted than the certificate itself computes. Expect to pay the gap when you file your return."
        : "More tax was deducted than the certificate computes. The excess is claimed through your return.",
    whenUnchecked: "Enter the certificate TDS total to compare.",
    ask: "Why does the TDS deducted differ from the net tax payable on the certificate?",
  });

  if (previous) {
    add({
      id: "previousTds",
      section: "Tax deducted (TDS)",
      label: "Previous employer TDS taken into account",
      row: "Row 19",
      certificate: cert.declaredTds,
      compare: previous.tds,
      compareLabel: "Previous employer figures",
      matches: close(cert.declaredTds, previous.tds),
      whenMatch: "The declared TDS agrees with your previous employer figures.",
      whenDiffers:
        cert.declaredTds > previous.tds
          ? "The certificate credits more TDS than your previous employer figure. It may include other TDS you declared; check that it does."
          : `The certificate does not credit all the previous employer TDS. You can still claim it in your return if it appears in ${info.creditStatement}.`,
      whenUnchecked: "",
      ask: `Which TDS from my ${names.declaration} declaration did you take into account?`,
    });
  }

  // ——— Full year ———
  let fullYear: FullYear | null = null;
  if (!taxUnsupported) {
    const previousGross = previous ? previous.gross : cert.previousSalary;
    const salary = cert.grossSalary + previousGross;
    const exemptions = Math.min(salary, isNew ? cert.exemptOther : certExempt + (previous?.exemptions ?? 0));
    const standardDeduction = Math.min(stdCap, salary - exemptions);
    const professionalTax = isNew ? 0 : totalPt;
    const otherSalaryDeductions = cert.otherSalaryDeductions + (previous?.otherSalaryDeductions ?? 0);
    const salaryIncome = Math.max(0, salary - exemptions - standardDeduction - professionalTax - otherSalaryDeductions);
    const otherIncomeNet =
      cert.otherIncome - (isNew ? 0 : Math.min(cert.housePropertyLoss, HOUSE_PROPERTY_SETOFF_CAP));
    const pfAll = (payslips.employeePf ?? 0) + (previous?.employeePf ?? 0);
    const chapterViii = isNew
      ? cert.employerNps
      : Math.min(s123Cap, Math.max(cert.section123, pfAll)) + cert.employerNps + allowedOtherViii;
    const taxableIncome = Math.max(0, salaryIncome + otherIncomeNet - chapterViii);
    const liability = computeLiabilityOnTaxableIncome(regime, taxableIncome, fy, ageBand);
    const taxForYear = Math.max(0, liability.total - cert.relief);
    const previousTds = previous?.tds ?? 0;
    const otherTdsAndTcs = Math.max(0, cert.declaredTds - previousTds) + cert.declaredTcs;
    const currentTds = cert.tdsDeducted ?? payslips.tds;
    fullYear = {
      salary,
      exemptions,
      standardDeduction,
      professionalTax,
      otherSalaryDeductions,
      salaryIncome,
      otherIncomeNet,
      chapterViii,
      liability,
      relief: cert.relief,
      taxForYear,
      currentTds,
      previousTds,
      otherTdsAndTcs,
      expectedCurrentTds: Math.max(0, taxForYear - previousTds - otherTdsAndTcs),
      balance: currentTds === null ? null : taxForYear - currentTds - previousTds - otherTdsAndTcs,
    };
  }

  const counts: Record<LineStatus, number> = { match: 0, differs: 0, unchecked: 0 };
  for (const line of lines) counts[line.status] += 1;

  return {
    lines,
    fullYear,
    unsupported: taxUnsupported
      ? "Old-regime slabs for people aged 60 or above are not calculated here, so the full-year tax estimate is not shown."
      : null,
    warnings,
    counts,
  };
}
