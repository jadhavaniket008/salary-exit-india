import { describe, expect, it } from "vitest";
import { sanitizeParams } from "@/lib/analytics/events";
import { parseAmount } from "@/lib/financial/money";
import { computeLiabilityOnTaxableIncome } from "@/lib/financial/tax/liability";
import { employeePf, evaluatePackage } from "@/lib/financial/salary/package";
import { buildShareUrl } from "@/lib/sharing/links";

describe("liability", () => {
  it("applies the rebate and marginal relief around ₹12 lakh", () => {
    expect(computeLiabilityOnTaxableIncome("new", 1_200_000).total).toBe(0);
    // Tax is limited to the ₹10,000 above the threshold, then 4% cess.
    expect(computeLiabilityOnTaxableIncome("new", 1_210_000).total).toBeCloseTo(10_400, 2);
  });

  it("applies surcharge marginal relief just above ₹50 lakh", () => {
    const r = computeLiabilityOnTaxableIncome("new", 5_100_000);
    expect(r.slabTax).toBeCloseTo(1_110_000, 2);
    expect(r.surcharge).toBeCloseTo(70_000, 2);
    expect(r.total).toBeCloseTo(1_227_200, 2);
  });

  it("treats negative or invalid income as zero", () => {
    expect(computeLiabilityOnTaxableIncome("new", -1).total).toBe(0);
    expect(computeLiabilityOnTaxableIncome("old", Number.NaN).total).toBe(0);
  });
});

describe("PF and input parsing", () => {
  it("respects the wage ceiling", () => {
    expect(employeePf(1_200_000, "statutory-ceiling").monthly).toBe(3_000);
    expect(employeePf(1_200_000, "full-basic").monthly).toBe(12_000);
    expect(employeePf(1_200_000, "none").monthly).toBe(0);
  });

  it("accepts Indian separators and rejects negatives", () => {
    expect(parseAmount("12,50,000", { label: "Salary" })).toEqual({ ok: true, value: 1_250_000 });
    expect(parseAmount("-5", { label: "Salary" }).ok).toBe(false);
    expect(parseAmount("abc", { label: "Salary" }).ok).toBe(false);
  });
});

describe("privacy guards", () => {
  it("drops amounts, emails, free text and unknown keys from analytics", () => {
    expect(
      sanitizeParams({
        tool: "salary-hike",
        mode: "1500000",
        choice: "a@b.com",
        placement: "Acme Private Limited",
        salary: "high",
      })
    ).toEqual({ tool: "salary-hike" });
  });

  it("never carries user inputs in share URLs", () => {
    const url = new URL(
      buildShareUrl({
        origin: "https://www.salaryexit.in",
        path: "/salary-hike-calculator?current=1500000#x",
        tool: "salary-hike",
        channel: "whatsapp",
        scenarioId: "bad id=1500000",
      })
    );
    expect(Array.from(url.searchParams.keys())).toEqual(["utm_source", "utm_medium", "utm_campaign"]);
    expect(url.hash).toBe("");
  });
});

describe("professional tax in the old regime", () => {
  it("deducts it from taxable salary", () => {
    // 12,00,000 - 50,000 - 2,400 = 11,47,600 taxable; (12,500 + 1,00,000 + 44,280) x 1.04
    const result = evaluatePackage(
      { fixedGross: 1_200_000, variableTarget: 0, basic: 480_000, pfMode: "none", regime: "old", professionalTax: 2_400 },
      0
    );
    expect(result.annualTax).toBeCloseTo(163_051.2, 0);
  });
});