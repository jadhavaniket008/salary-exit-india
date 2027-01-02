/**
 * Salary and tax changes shown on the /salary-updates hub. Every entry comes from
 * docs/salaryexit-v2/04-financial-source-register.md (verified 31 December 2026);
 * the rule ID sits beside each one.
 */

import { ROUTES } from "@/lib/routes";

export type UpdateStatus = "Enacted" | "Not yet announced";

export type SalaryUpdate = {
  title: string;
  detail: string;
  status: UpdateStatus;
  effective: string;
  source: { label: string; url: string };
  link: { href: string; label: string };
};

const ACT = "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf";
const RULES = "https://www.incometaxindia.gov.in/documents/d/guest/en-notified-it-rules-2026-20-03-2026-pdf";

export const REFERENCE_CHANGES: readonly { topic: string; earlier: string; now: string }[] = [
  { topic: "Income-tax law", earlier: "Act, 1961", now: "Act, 2025" },
  { topic: "Year wording", earlier: "FY and AY", now: "Tax Year" },
  { topic: "TDS on salary", earlier: "Sec. 192", now: "Sec. 392" },
  { topic: "Salary deductions", earlier: "Sec. 16", now: "Sec. 19" },
  { topic: "Rebate", earlier: "Sec. 87A", now: "Sec. 156" },
  { topic: "New regime", earlier: "Sec. 115BAC", now: "Sec. 202" },
  { topic: "Investments", earlier: "Sec. 80C", now: "Sec. 123" },
  { topic: "Health insurance", earlier: "Sec. 80D", now: "Sec. 126" },
  { topic: "Employer NPS", earlier: "Sec. 80CCD(2)", now: "Sec. 124" },
  { topic: "HRA exemption", earlier: "Sec. 10(13A)", now: "Sch. III, Sl. 11" },
  { topic: "Previous employer salary", earlier: "Form 12B / 12BAA", now: "Form 122" },
  { topic: "Claims and proofs", earlier: "Form 12BB", now: "Form 124" },
  { topic: "Salary TDS certificate", earlier: "Form 16", now: "Form 130" },
  { topic: "Quarterly salary TDS return", earlier: "Form 24Q", now: "Form 138" },
  { topic: "Tax statement", earlier: "Form 26AS / AIS", now: "Form 168" },
];

export const SALARY_UPDATES: readonly SalaryUpdate[] = [
  {
    // TAX-SLAB-NEW-2627, TAX-STD-DED-2627, TAX-REBATE-NEW-2627
    title: "Income-tax Act, 2025 applies to salary",
    detail:
      "New-regime slabs start with nil up to ₹4,00,000. The standard deduction is ₹75,000 (₹50,000 in the old regime), and residents with income up to ₹12,00,000 get a rebate of up to ₹60,000 with marginal relief just above it.",
    status: "Enacted",
    effective: "1 April 2026",
    source: { label: "Income-tax Act, 2025", url: ACT },
    link: { href: ROUTES.jobSwitchTaxCalculator, label: "Job switch tax calculator" },
  },
  {
    // FORM-122-2627
    title: "Form 122 replaces Forms 12B and 12BAA",
    detail: "One declaration to your current employer for other-employer salary, house property loss, other income and TDS or TCS.",
    status: "Enacted",
    effective: "1 April 2026",
    source: { label: "Form 122 guidance note", url: "https://www.incometaxindia.gov.in/documents/d/guest/fn-122" },
    link: { href: ROUTES.previousEmployerDeclaration, label: "Previous employer declaration" },
  },
  {
    // FORM-124-2627
    title: "Form 124 replaces Form 12BB",
    detail: "The statement of HRA, leave travel, home-loan interest and Chapter VIII claims you give your employer.",
    status: "Enacted",
    effective: "1 April 2026",
    source: { label: "Form 124 guidance note", url: "https://www.incometaxindia.gov.in/documents/d/guest/fn-124" },
    link: { href: ROUTES.investmentProofChecklist, label: "Investment proof checklist" },
  },
  {
    // TAX-HRA-2627
    title: "HRA 50% limit covers eight cities",
    detail: "Mumbai, Kolkata, Delhi, Chennai, Hyderabad, Pune, Ahmedabad and Bengaluru. Old regime only.",
    status: "Enacted",
    effective: "1 April 2026",
    source: { label: "Income-tax Rules, 2026 (rule 279)", url: RULES },
    link: { href: ROUTES.hraCalculator, label: "HRA calculator" },
  },
  {
    // TAX-DED-124-2627, TAX-PERQ-RETIRAL-2627
    title: "Employer NPS and retirement contributions",
    detail:
      "Employer NPS is deductible up to 14% of salary for all employers in the new regime (10% for non-government employers in the old). Employer PF, NPS and superannuation above ₹7,50,000 a year together are a taxable perquisite.",
    status: "Enacted",
    effective: "1 April 2026",
    source: { label: "Income-tax Act, 2025 (sections 17 and 124)", url: ACT },
    link: { href: ROUTES.salaryStructureOptimiser, label: "Salary structure comparison" },
  },
  {
    // ESOP-TAXPOINT-2627
    title: "ESOP perquisite under the 2025 Act",
    detail:
      "The perquisite is fair market value on the exercise date less the amount paid, taxed on allotment or transfer. A later sale is taxed separately as capital gains.",
    status: "Enacted",
    effective: "1 April 2026",
    source: { label: "Income-tax Act, 2025 (section 17)", url: ACT },
    link: { href: ROUTES.esopRsuCalculator, label: "ESOP and RSU calculator" },
  },
  {
    // LAB-COMMENCE, LAB-RULES-CENTRAL, LAB-RULES-STATE
    title: "Four Labour Codes in force",
    detail:
      "A common “wages” definition with a 50% cap on excluded pay applies. Central rules were notified on 8 May 2026; State rules differ and are not all confirmed here.",
    status: "Enacted",
    effective: "21 November 2025",
    source: { label: "Commencement notification", url: "https://egazette.gov.in/WriteReadData/2025/267885.pdf" },
    link: { href: ROUTES.labourCodeSalaryCalculator, label: "Labour code salary simulator" },
  },
  {
    // PF-CEILING-25000
    title: "EPF wage ceiling raised to ₹25,000",
    detail: "Up from ₹15,000 a month. September 2026 was computed in two parts.",
    status: "Enacted",
    effective: "17 September 2026",
    source: {
      label: "PIB release",
      url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2310973&lang=2&reg=48",
    },
    link: { href: ROUTES.epfCalculator, label: "EPF calculator" },
  },
  {
    // PF-INTEREST-2526
    title: "EPF interest for FY 2026-27",
    detail: "Not declared yet. The latest declared rate is 8.25% for FY 2025-26; do not treat it as this year’s rate.",
    status: "Not yet announced",
    effective: "No date",
    source: { label: "EPFO wage ceiling FAQ (Q47)", url: "https://pmvbry-cdn.epfindia.gov.in/wp-content/uploads/2026/09/EPFO_Wage_Ceiling_FAQs.pdf" },
    link: { href: ROUTES.epfCalculator, label: "EPF calculator" },
  },
  {
    // PT-WB-FROM-2026-10
    title: "West Bengal professional tax slabs changed",
    detail: "Monthly salary up to ₹20,000 is nil; the top slab, above ₹1,00,000, is ₹208 a month.",
    status: "Enacted",
    effective: "1 October 2026",
    source: { label: "West Bengal notification 1607-F.T.", url: "https://professiontax.wb.gov.in/assets_file/NEW_SCHEDULE_1607_F.T.pdf" },
    link: { href: ROUTES.ctcToInHandCalculator, label: "CTC to in-hand calculator" },
  },
  {
    // DA-2026-07
    title: "Central government DA at 63%",
    detail: "Dearness allowance is 63% of basic pay. The rate due from 1 January 2027 has not been announced.",
    status: "Enacted",
    effective: "1 July 2026",
    source: { label: "DoE office memorandum", url: "https://www.icmr.gov.in/icmrobject/uploads/Circular/1793863549_7thcpceng.pdf" },
    link: { href: ROUTES.governmentSalary, label: "Government salary calculator" },
  },
  {
    // CPC8-CONSTITUTION, CPC8-STATUS-2026-12-31
    title: "8th Pay Commission recommendations",
    detail:
      "The Commission is constituted; no report, fitment factor or effective date was found announced by 31 December 2026. Any figure you see for these is a scenario.",
    status: "Not yet announced",
    effective: "No date",
    source: { label: "Lok Sabha answer, 10 August 2026", url: "https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3571_uBzBwv.pdf" },
    link: { href: ROUTES.governmentSalary, label: "Government salary calculator" },
  },
  {
    // BUDGET-2027-DATE
    title: "Union Budget 2027",
    detail:
      "No presentation date or tax change had been officially published by 31 December 2026. 1 February is only a convention.",
    status: "Not yet announced",
    effective: "No date",
    source: { label: "PIB: pre-budget consultations", url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2342200&lang=2&reg=48" },
    link: { href: ROUTES.budgetSalaryCalculator, label: "Budget 2027 salary scenarios" },
  },
];
