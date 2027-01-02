/**
 * Official pages behind the regulatory tools. Register IDs refer to
 * docs/salaryexit-v2/04-financial-source-register.md (verified 31 December 2026).
 */

export type RegulatorySource = { label: string; url: string; note?: string };

export const SOURCES = {
  /** ACT */
  incomeTaxAct: {
    label: "Income-tax Act 2025 (as amended by the Finance Act 2026)",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf",
    note: "Official",
  },
  /** FA26 */
  financeAct2026: {
    label: "Finance Act 2026 (Gazette)",
    url: "https://egazette.gov.in/WriteReadData/2026/271439.pdf",
    note: "Official",
  },
  /** RATES */
  taxRates: {
    label: "Income Tax Department — tax rates",
    url: "https://wm.incometaxindia.gov.in/w/%E2%80%8Btax-rates-2",
    note: "Official",
  },
  /** RULES26 */
  incomeTaxRules: {
    label: "Income-tax Rules, 2026 (Notification 22/2026)",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/en-notified-it-rules-2026-20-03-2026-pdf",
    note: "Official",
  },
  /** TAX-HRA-2627 */
  scheduleIII: {
    label: "Income-tax Act 2025 — Schedule III",
    url: "https://wm.incometaxindia.gov.in/w/schedule-iii-7",
    note: "Official",
  },
  /** FORM-124-2627 */
  form124: {
    label: "Form 124 (earlier Form 12BB) note",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/fn-124",
    note: "Official",
  },
  /** BUDGET-2027-DATE */
  preBudget: {
    label: "PIB — Budget 2027 pre-budget consultations (no presentation date announced)",
    url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2342200&lang=2&reg=48",
    note: "Official",
  },
  /** LAB-COMMENCE */
  codeCommencement: {
    label: "Gazette — Code on Wages commencement (21 November 2025)",
    url: "https://egazette.gov.in/WriteReadData/2025/267885.pdf",
    note: "Official",
  },
  /** LAB-WAGE-2Y */
  wageDefinition: {
    label: "Ministry of Labour — definition of “wages”",
    url: "https://www.labour.gov.in/static/uploads/2025/06/c328da14bbb15fc4ad571dc33e7a4ab3.pdf",
    note: "Official",
  },
  /** FAQ-DEC */
  faqDecember: {
    label: "Ministry of Labour FAQ, 30 December 2025",
    url: "https://www.labour.gov.in/static/uploads/2026/01/de4758d5bfeffc456d7de97a801891b0.pdf",
    note: "Official guidance, not binding",
  },
  /** FAQ-MAR */
  faqMarch: {
    label: "Ministry of Labour FAQ, 16 March 2026",
    url: "https://www.labour.gov.in/static/uploads/2026/03/a4ccf4c6d97c4f1f36a6d83f8c64213d.pdf",
    note: "Official guidance, not binding",
  },
  /** LAB-GRAT-ELIGIBILITY */
  socialSecurityCode: {
    label: "Code on Social Security, 2020 (India Code)",
    url: "https://www.indiacode.nic.in/indiacode/bitstream/123456789/16823/1/aA2020-36.pdf",
    note: "Official",
  },
  /** LAB-RULES-STATE */
  stateRules: {
    label: "Lok Sabha answer on State Labour Code rules",
    url: "https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU2438_tUlmjB.pdf",
    note: "Official",
  },
  /** EPFOFAQ */
  epfoFaq: {
    label: "EPFO wage ceiling FAQs (September 2026)",
    url: "https://pmvbry-cdn.epfindia.gov.in/wp-content/uploads/2026/09/EPFO_Wage_Ceiling_FAQs.pdf",
    note: "Official",
  },
  /** PF-CEILING-25000 */
  pfCeiling25000: {
    label: "PIB — EPF wage ceiling ₹25,000 from 17 September 2026",
    url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2310973&lang=2&reg=48",
    note: "Official",
  },
  /** PF-CEILING-15000 */
  pfCeiling15000: {
    label: "PIB — earlier ₹15,000 ceiling and the revision",
    url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2314111",
    note: "Official",
  },
} satisfies Record<string, RegulatorySource>;
