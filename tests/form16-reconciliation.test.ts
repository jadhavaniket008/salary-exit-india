import { describe, expect, it } from "vitest";
import { buildChecklist } from "@/lib/financial/form16/checklist";
import {
  EMPTY_FORM,
  EXAMPLE_JOB_CHANGE,
  EXAMPLE_MISMATCH,
  parseReconForm,
  type ReconForm,
} from "@/lib/financial/form16/form";
import { reconcile, type ReconResult } from "@/lib/financial/form16/reconcile";

function run(form: ReconForm) {
  const parsed = parseReconForm(form);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  return { input: parsed.input, result: reconcile(parsed.input) };
}

const line = (result: ReconResult, id: string) => {
  const found = result.lines.find((l) => l.id === id);
  if (!found) throw new Error(`no line ${id}`);
  return found;
};

function form(patch: {
  kind?: ReconForm["kind"];
  regime?: ReconForm["regime"];
  age?: ReconForm["age"];
  certificate?: Partial<ReconForm["certificate"]>;
  payslips?: Partial<ReconForm["payslips"]>;
  previous?: Partial<ReconForm["previous"]>;
}): ReconForm {
  return {
    ...EMPTY_FORM,
    kind: patch.kind ?? "form130",
    regime: patch.regime ?? "new",
    age: patch.age ?? "under60",
    hasPrevious: patch.previous !== undefined,
    certificate: { ...EMPTY_FORM.certificate, ...patch.certificate },
    payslips: { ...EMPTY_FORM.payslips, ...patch.payslips },
    previous: { ...EMPTY_FORM.previous, ...patch.previous },
  };
}

/*
 * Hand computation (new regime, job change):
 *   salary 7,50,000 + 10,50,000 = 18,00,000; less 75,000 = 17,25,000
 *   slabs: 20,000 + 40,000 + 60,000 + 20% of 1,25,000 (25,000) = 1,45,000
 *   no rebate (excess over 12L is far above the tax); cess 5,800; total 1,50,800
 *   TDS nil, so 1,50,800 is still payable.
 */
describe("two employers, previous salary not declared (new regime)", () => {
  const { result } = run(EXAMPLE_JOB_CHANGE);

  it("shows the full-year shortfall", () => {
    expect(result.fullYear?.salary).toBe(1_800_000);
    expect(result.fullYear?.standardDeduction).toBe(75_000);
    expect(result.fullYear?.liability.taxableIncome).toBe(1_725_000);
    expect(result.fullYear?.liability.slabTax).toBeCloseTo(145_000, 2);
    expect(result.fullYear?.liability.total).toBeCloseTo(150_800, 2);
    expect(result.fullYear?.balance).toBeCloseTo(150_800, 2);
  });

  it("flags only the missing previous salary; the certificate is internally consistent", () => {
    expect(result.lines.filter((l) => l.status === "differs").map((l) => l.id)).toEqual(["previousSalary"]);
    expect(line(result, "taxPayable").status).toBe("match");
    expect(line(result, "previousSalary").ask).toContain("Form 122");
  });
});

/*
 * Hand computation: previous 8,00,000 (TDS 20,000), current 14,00,000, both on Part C.
 *   row 6 = 14,00,000 + 8,00,000 − 75,000 = 21,25,000
 *   slabs: 2,00,000 up to 20L + 25% of 1,25,000 (31,250) = 2,31,250; cess 9,250; total 2,40,500
 *   net = 2,40,500 − 20,000 = 2,20,500
 */
describe("two employers, previous salary declared (new regime)", () => {
  const combined = form({
    certificate: {
      grossSalary: "14,00,000",
      previousSalary: "800000",
      standardDeduction: "75000",
      salaryIncome: "2125000",
      taxableIncome: "2125000",
      taxPayable: "240500",
      declaredTds: "20000",
      netTaxPayable: "220500",
      tdsDeducted: "220500",
    },
    payslips: { gross: "1400000", tds: "220500" },
    previous: { gross: "800000", tds: "20000" },
  });
  const { result } = run(combined);

  it("matches every comparable line and leaves nothing payable", () => {
    expect(result.counts.differs).toBe(0);
    for (const id of ["gross", "previousSalary", "salaryIncome", "taxableIncome", "taxPayable", "netTax", "tdsPayslips", "tdsVsNet", "previousTds"]) {
      expect(line(result, id).status, id).toBe("match");
    }
    expect(result.fullYear?.expectedCurrentTds).toBeCloseTo(220_500, 2);
    expect(result.fullYear?.balance).toBeCloseTo(0, 2);
  });

  it("flags previous TDS that the certificate did not take into account", () => {
    const missing = run({ ...combined, certificate: { ...combined.certificate, declaredTds: "" } });
    expect(line(missing.result, "previousTds").status).toBe("differs");
    expect(line(missing.result, "netTax").status).toBe("differs");
  });

  it("warns when gross salary appears to include the previous employer already", () => {
    const double = run(form({
      certificate: { grossSalary: "2200000" },
      payslips: { gross: "1400000" },
      previous: { gross: "800000" },
    }));
    expect(double.result.warnings.join(" ")).toContain("counted twice");
  });
});

/*
 * Hand computation (old regime):
 *   certificate row 12 = 11,85,000: 12,500 + 1,00,000 + 30% of 1,85,000 = 1,68,000; cess 6,720; 1,74,720
 *   full year: 15,00,000 − 1,80,000 HRA − 50,000 − 2,400 PT = 12,67,600
 *   less PF 96,000 and health 25,000 = 11,46,600
 *   tax 1,12,500 + 30% of 1,46,600 (43,980) = 1,56,480; cess 6,259.20; total 1,62,739.20
 *   TDS 1,74,720, so 11,980.80 excess.
 */
describe("one employer with mismatches (old regime)", () => {
  const { input, result } = run(EXAMPLE_MISMATCH);

  it("finds exactly the four planted differences", () => {
    expect(result.lines.filter((l) => l.status === "differs").map((l) => l.id)).toEqual([
      "gross",
      "professionalTax",
      "section123",
      "tdsPayslips",
    ]);
    expect(line(result, "gross").compare).toBe(1_480_000);
    expect(line(result, "section123").compare).toBe(96_000);
  });

  it("recalculates the certificate and the full year", () => {
    expect(line(result, "taxPayable").compare).toBeCloseTo(174_720, 2);
    expect(line(result, "taxPayable").status).toBe("match");
    expect(result.fullYear?.salaryIncome).toBe(1_267_600);
    expect(result.fullYear?.liability.taxableIncome).toBe(1_146_600);
    expect(result.fullYear?.liability.total).toBeCloseTo(162_739.2, 2);
    expect(result.fullYear?.balance).toBeCloseTo(-11_980.8, 2);
  });

  it("builds a checklist with each difference and the question to ask", () => {
    const text = buildChecklist(input, result);
    expect(text).toContain("LINES THAT DIFFER (4)");
    expect(text).toContain("Gross salary from this employer (Row 1(d))");
    expect(text).toContain("Certificate: ₹15,00,000 | Payslips, less reimbursements: ₹14,80,000");
    expect(text.match(/Ask payroll:/g)).toHaveLength(4);
    expect(text).toContain("About ₹11,981 may have been deducted in excess");
    expect(text).toContain("TRACES");
  });
});

describe("regime rules", () => {
  it("applies marginal relief just above ₹12 lakh", () => {
    // Slab tax 61,500; capped at the ₹10,000 excess; cess 400.
    const { result } = run(form({ certificate: { grossSalary: "1285000", standardDeduction: "75000", taxableIncome: "1210000", taxPayable: "10400" } }));
    expect(line(result, "taxPayable").compare).toBeCloseTo(10_400, 2);
    expect(line(result, "taxPayable").status).toBe("match");
  });

  it("flags HRA, professional tax, 80C-type and health claims in the new regime and ignores them in the estimate", () => {
    const { result } = run(form({
      certificate: { grossSalary: "2000000", exemptHra: "100000", professionalTax: "2500", section123: "150000", health: "25000", employerNps: "60000", housePropertyLoss: "200000" },
    }));
    for (const id of ["exemptions", "professionalTax", "section123", "otherChapterViii"]) {
      expect(line(result, id).status, id).toBe("differs");
    }
    // 20,00,000 − 75,000 − 60,000 employer NPS; no HRA, PT, 123, 126 or house property loss.
    expect(result.fullYear?.liability.taxableIncome).toBe(1_865_000);
  });

  it("applies headline limits and the house property set-off cap in the old regime", () => {
    const { result } = run(form({
      regime: "old",
      certificate: { grossSalary: "2000000", section123: "200000", ownNps: "80000", health: "25000", housePropertyLoss: "300000" },
    }));
    expect(line(result, "section123").status).toBe("differs");
    expect(line(result, "otherChapterViii").status).toBe("differs");
    // 20,00,000 − 50,000 − 2,00,000 loss − 1,50,000 − 50,000 − 25,000
    expect(result.fullYear?.liability.taxableIncome).toBe(1_525_000);
  });

  it("allows the standard deduction once across two employers, old regime", () => {
    const { result } = run(form({
      regime: "old",
      certificate: { grossSalary: "600000" },
      previous: { gross: "600000", professionalTax: "1000" },
      payslips: { professionalTax: "2000" },
    }));
    expect(result.fullYear?.standardDeduction).toBe(50_000);
    expect(result.fullYear?.professionalTax).toBe(3_000);
    expect(result.warnings.join(" ")).toContain("₹2,500");
  });

  it("estimates old-regime tax for a resident aged 60 to 79", () => {
    const { result } = run(form({ regime: "old", age: "senior", certificate: { grossSalary: "1000000", taxPayable: "1000", taxableIncome: "950000" } }));
    expect(result.fullYear).not.toBeNull();
    expect(result.unsupported).toBeNull();
    expect(result.fullYear?.liability.total).toBeGreaterThan(0);
  });

  it("uses Form 16 wording with no Form 130 row numbers for FY 2025–26", () => {
    const { input, result } = run({ ...EXAMPLE_MISMATCH, kind: "form16" });
    expect(result.lines.every((l) => l.row === null)).toBe(true);
    expect(line(result, "section123").label).toContain("80C");
    expect(result.fullYear?.liability.total).toBeCloseTo(162_739.2, 2);
    const text = buildChecklist(input, result);
    expect(text).toContain("FY 2025–26");
    expect(text).toContain("Form 12BB");
    expect(text).not.toContain("Form 124");
  });
});

describe("missing figures and validation", () => {
  it("marks comparisons as not made instead of treating blanks as zero", () => {
    const { result } = run(form({ certificate: { grossSalary: "1000000" } }));
    for (const id of ["gross", "standardDeduction", "salaryIncome", "taxableIncome", "taxPayable", "netTax", "tdsPayslips", "tdsVsNet"]) {
      expect(line(result, id).status, id).toBe("unchecked");
      expect(line(result, id).ask, id).toBeNull();
    }
    expect(result.fullYear?.balance).toBeNull();
  });

  it("treats differences up to ₹10 as rounding", () => {
    const near = run(form({ certificate: { grossSalary: "1000010" }, payslips: { gross: "1000000" } }));
    expect(line(near.result, "gross").status).toBe("match");
    const far = run(form({ certificate: { grossSalary: "1000011" }, payslips: { gross: "1000000" } }));
    expect(line(far.result, "gross").status).toBe("differs");
  });

  it("requires certificate gross salary and rejects negative or non-numeric entries", () => {
    const empty = parseReconForm(EMPTY_FORM);
    expect(empty.ok).toBe(false);
    expect(empty.errors["certificate.grossSalary"]).toBeDefined();
    const bad = parseReconForm(form({ certificate: { grossSalary: "abc" }, payslips: { tds: "-5" }, previous: {} }));
    expect(Object.keys(bad.errors).sort()).toEqual(["certificate.grossSalary", "payslips.tds", "previous.gross"]);
  });
});
