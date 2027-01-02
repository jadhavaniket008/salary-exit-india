/**
 * Financial audit 2026-12-31: published figures and rules in prose.
 *
 * Expected numbers are hand calculations from the Tax Year 2026-27 rates
 * (https://wm.incometaxindia.gov.in/w/%E2%80%8Btax-rates-2), written out below.
 * They are never produced by the calculator functions.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { LPA_LANDING_PAGES } from "@/lib/content/lpa-pages.config";
import { SALARY_ENOUGH_PAGES } from "@/lib/content/salary-enough-pages.config";

const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8").replace(/\s+/g, " ");
const lpaText = (lpa: number) => JSON.stringify(LPA_LANDING_PAGES.find((p) => p.lpa === lpa));

describe("LPA landing pages quote the correct new-regime annual tax", () => {
  /*
   * Taxable = gross − 75,000. Slabs: 0–4L nil, 4–8L 5%, 8–12L 10%, 12–16L 15%,
   * 16–20L 20%, 20–24L 25%, above 24L 30%; then 4% cess.
   * 14L: 13.25L → 20,000 + 40,000 + 15% × 1.25L = 78,750 → 81,900
   * 16L: 15.25L → 60,000 + 15% × 3.25L = 1,08,750 → 1,13,100
   * 17L: 16.25L → 1,20,000 + 20% × 0.25L = 1,25,000 → 1,30,000
   * 19L: 18.25L → 1,20,000 + 20% × 2.25L = 1,65,000 → 1,71,600
   * 13L: 12.25L → slab tax 63,750, marginal relief caps at 25,000 → 26,000
   */
  it.each([
    [13, "₹26,000"],
    [14, "₹81,900"],
    [16, "₹1,13,100"],
    [17, "₹1,30,000"],
    [19, "₹1,71,600"],
  ])("%i LPA page states %s", (lpa, annualTax) => {
    expect(lpaText(lpa)).toContain(annualTax);
  });

  it("drops the earlier wrong ranges", () => {
    const all = JSON.stringify(LPA_LANDING_PAGES);
    for (const wrong of ["1,05,000–₹1,12,000", "1,55,000–₹1,65,000", "1,80,000–₹1,92,000", "2,25,000–₹2,40,000", "₹2,32,500", "begins at ₹15L taxable", "0.5–1%"]) {
      expect(all, wrong).not.toContain(wrong);
    }
  });

  /*
   * Old-regime break-even at 50L: new tax 10,99,800 ÷ 1.04 = 10,57,500.
   * Old slab tax above 10L = 1,12,500 + 30% × (T − 10L) → T = 41.5L.
   * Gross 50L − 50,000 = 49.5L, so 8L of further deductions.
   * With 10L: T = 39.5L → 9,97,500... 1,12,500 + 30% × 29.5L = 9,97,500 → 10,37,400, saving 62,400.
   */
  it("states the 50 LPA old-regime break-even", () => {
    expect(lpaText(50)).toContain("₹8L of deductions");
    expect(lpaText(50)).toContain("₹62,400");
  });
});

describe("salary-enough pages quote the modelled monthly in-hand", () => {
  /*
   * Gross ÷ 12 − employee PF 3,000 − PT (2,500 ÷ 12 = 208) − tax ÷ 12:
   * 10L: 83,333 − 3,208 − 0 = 80,125
   * 15L: 1,25,000 − 3,208 − 8,125 = 1,13,667
   * 30L: 2,50,000 − 3,208 − 39,650 = 2,07,142
   */
  const text = (slug: string) => JSON.stringify(SALARY_ENOUGH_PAGES.find((p) => p.slug === slug));

  it.each([
    ["is-10-lpa-good-in-bangalore", "₹80,100"],
    ["is-15-lpa-good-in-pune", "₹1,13,700"],
    ["is-30-lpa-good-in-mumbai", "₹2,07,100"],
  ])("%s states %s", (slug, figure) => {
    expect(text(slug)).toContain(figure);
  });

  it("has no stale take-home ranges, invented percentile or surcharge-below-50L claim", () => {
    const all = JSON.stringify(SALARY_ENOUGH_PAGES);
    for (const wrong of ["82,000–₹85,000", "92,000–₹95,000", "1,05,000–₹1,08,000", "1,37,000–₹1,42,000", "1,68,000–₹1,72,000", "1,95,000–₹2,05,000", "₹81,300", "₹1,14,400", "₹2,08,400", "surcharge begins to apply", "top 5%"]) {
      expect(all, wrong).not.toContain(wrong);
    }
  });
});

describe("guides and calculator pages", () => {
  /*
   * ₹18L example. New: 17.25L → 1,45,000 → 1,50,800.
   * Old: 18L − 50,000 − 1.4L − 1.5L − 25,000 − 50,000 = 13.85L
   *      → 1,12,500 + 30% × 3.85L = 2,28,000 → 2,37,120.
   * With 2L home-loan interest: 11.85L → 1,68,000 → 1,74,720.
   */
  it("old-vs-new worked example", () => {
    const body = read("components/content/guides/OldVsNewRegimeBody.tsx");
    for (const figure of ["₹1,50,800", "₹13.85L", "₹2,37,120", "₹1,74,720"]) expect(body).toContain(figure);
    expect(body).not.toContain("₹2.29L");
  });

  // Maharashtra Profession Tax Act schedule (mahagst.gov.in): ₹200 × 11 + ₹300 = ₹2,500.
  it("states the Maharashtra annual professional tax as 2,500", () => {
    const body = read("components/content/guides/WhatAffectsInHandBody.tsx");
    expect(body).toContain("total ₹2,500/year");
    expect(body).not.toContain("₹2,400/year");
  });

  // Income-tax Act 2025 s.19(1) Table Sl. 13–14: 10 months' average salary, not the average itself.
  it("states the leave encashment limit as ten months' salary", () => {
    const body = read("components/content/guides/LeaveEncashmentRulesBody.tsx");
    expect(body).toContain("10 months&apos; salary");
    expect(body).not.toContain("<li>Average salary of the last 10 months before leaving</li>");
  });

  // 15L CTC − 36,000 employer PF − 12,000 insurance = 14.52L.
  it("subtracts employer costs correctly", () => {
    expect(read("components/content/guides/SalaryStructureIndiaBody.tsx")).toContain("₹14.52 LPA");
  });

  // Section 202 new regime is the default from FY 2023-24 (AY 2024-25).
  it("dates the new-regime default correctly", () => {
    const body = read("app/(site)/ctc-to-in-hand-calculator/page.tsx");
    expect(body).toContain("since FY 2023-24");
    expect(body).not.toContain("FY 2024-25 onwards");
  });

  // Income-tax Rules 2026, rule 211: Form 121 replaces Forms 15G/15H.
  // https://www.incometaxindia.gov.in/documents/d/guest/fn-121
  it("names Form 121 for no-TDS declarations", () => {
    expect(read("components/content/guides/PfWithdrawalRulesBody.tsx")).toContain("Form 121");
  });
});
