import { describe, expect, it } from "vitest";
import { analysePayslip, checkPf, comparePayslips } from "@/lib/financial/payslip/analyse";
import { MAX_PAYSLIP_FILE_BYTES, readPayslipTextFile } from "@/lib/financial/payslip/file";
import {
  EXAMPLE_CURRENT_PAYSLIP,
  EXAMPLE_PREVIOUS_PAYSLIP,
  readPayslipForm,
  toPayslipForm,
} from "@/lib/financial/payslip/form";
import { maskSensitive } from "@/lib/financial/payslip/mask";
import { parsePayslipText } from "@/lib/financial/payslip/parse";

// Every identifier and amount in this file is synthetic.

const options = { period: "from-oct-2026", employerPfListedAsDeduction: false } as const;
const bytes = (text: string) => new TextEncoder().encode(text);

describe("payslip reconciliation", () => {
  it("reconciles the illustrative payslip", () => {
    // Earnings 60000+24000+36000+5000 = 125000; deductions 3000+200+8100 = 11300; net 113700.
    const a = analysePayslip(EXAMPLE_CURRENT_PAYSLIP, options);
    expect(a.gross).toMatchObject({ status: "match", earningsTotal: 125_000, interpretation: "all" });
    expect(a.net).toMatchObject({ status: "match", deductionsTotal: 11_300, computedNet: 113_700, difference: 0 });
    expect(a.bank).toMatchObject({ status: "match", difference: 0 });
    expect(a.recurringMonthly).toBe(120_000);
    expect(a.oneTimeEarnings).toBe(5_000);
    expect(a.annualisedRecurringGross).toBe(1_440_000);
    expect(a.employerPfDeducted).toBe(false);
    expect(a.flags).toEqual([]);
    expect(a.questions.length).toBeGreaterThan(0);
  });

  it("reports gross, net and bank gaps", () => {
    // Earnings 50000 vs gross 51000 (+1000). 51000-3000-200 = 47800 vs net 46000 (-1800). Bank 45000 (-1000).
    const a = analysePayslip(
      {
        basic: 30_000,
        specialAllowance: 20_000,
        employeePf: 3_000,
        professionalTax: 200,
        grossPay: 51_000,
        netPay: 46_000,
        bankCredit: 45_000,
      },
      options
    );
    expect(a.gross).toMatchObject({ status: "mismatch", difference: 1_000 });
    expect(a.net).toMatchObject({ status: "mismatch", computedNet: 47_800, difference: -1_800 });
    expect(a.bank).toMatchObject({ status: "mismatch", difference: -1_000 });
    expect(a.flags.map((f) => f.id)).toEqual(["gross-mismatch", "net-mismatch", "bank-mismatch"]);
  });

  it("treats a rounding difference of ₹2 as a match and ₹3 as a gap", () => {
    expect(analysePayslip({ basic: 10_000, grossPay: 10_002 }, options).gross.status).toBe("match");
    expect(analysePayslip({ basic: 10_000, grossPay: 10_003 }, options).gross.status).toBe("mismatch");
  });

  it("handles loss of pay shown inside gross or as a deduction", () => {
    const base = { basic: 30_000, specialAllowance: 20_000, lossOfPay: 2_000, employeePf: 3_000, netPay: 45_000 };
    const insideGross = analysePayslip({ ...base, grossPay: 48_000 }, options);
    expect(insideGross.gross.interpretation).toBe("after-loss-of-pay");
    expect(insideGross.net).toMatchObject({ status: "match", deductionsTotal: 3_000 });
    const asDeduction = analysePayslip({ ...base, grossPay: 50_000 }, options);
    expect(asDeduction.net).toMatchObject({ status: "match", deductionsTotal: 5_000 });
  });

  it("handles reimbursements paid outside gross", () => {
    // Gross 40000 excludes 3000 reimbursement: 40000-3000 PF+3000 = 40000.
    const a = analysePayslip(
      { basic: 40_000, reimbursements: 3_000, employeePf: 3_000, grossPay: 40_000, netPay: 40_000 },
      options
    );
    expect(a.gross.interpretation).toBe("excluding-reimbursements");
    expect(a.net.status).toBe("match");
    expect(a.annualisedRecurringGross).toBe(480_000);
  });

  it("flags employer PF when net pay shows it was deducted", () => {
    // 50000 - 3000 - 200 - 3000 (employer) = 43800.
    const values = {
      basic: 30_000,
      hra: 12_000,
      specialAllowance: 8_000,
      employeePf: 3_000,
      employerPf: 3_000,
      professionalTax: 200,
      grossPay: 50_000,
      netPay: 43_800,
    };
    const inferred = analysePayslip(values, options);
    expect(inferred.employerPfDeducted).toBe(true);
    expect(inferred.net.status).toBe("match");
    expect(inferred.flags.map((f) => f.id)).toContain("employer-pf-deducted");
    const listed = analysePayslip(values, { ...options, employerPfListedAsDeduction: true });
    expect(listed.net.deductionsTotal).toBe(6_200);
    expect(listed.employerPfDeducted).toBe(true);
  });

  it("returns not-checked and no flags for an empty payslip", () => {
    const a = analysePayslip({}, options);
    expect([a.gross.status, a.net.status, a.bank.status, a.pf.status]).toEqual(
      Array(4).fill("not-checked")
    );
    expect(a.flags).toEqual([]);
    expect(a.annualisedRecurringGross).toBe(0);
  });

  it("asks about missing TDS only when a full year would attract tax", () => {
    // ₹2,00,000 × 12 = ₹24L (taxable); ₹50,000 × 12 = ₹6L (no new-regime tax).
    expect(analysePayslip({ specialAllowance: 200_000 }, options).flags.map((f) => f.id)).toContain("tds-missing");
    expect(analysePayslip({ specialAllowance: 50_000 }, options).flags.map((f) => f.id)).not.toContain("tds-missing");
  });

  it("flags professional tax above the yearly cap and stays finite for very large pay", () => {
    expect(analysePayslip({ basic: 50_000, professionalTax: 2_501 }, options).flags.map((f) => f.id)).toContain("pt-high");
    expect(analysePayslip({ basic: 10_000_000_000 }, options).annualisedRecurringGross).toBe(120_000_000_000);
  });
});

describe("PF sanity check", () => {
  // Basic + DA = 20000 + 10000 = 30000. Full 12% = 3600.
  const wage = { basic: 20_000, da: 10_000 };

  it("uses the ceiling that applied in the pay month", () => {
    expect(checkPf({ ...wage, employeePf: 3_000 }, "from-oct-2026")).toMatchObject({
      status: "matches-ceiling",
      ceiling: 25_000,
      expectedOnCeiling: 3_000,
      expectedOnFullWage: 3_600,
    });
    expect(checkPf({ ...wage, employeePf: 1_800 }, "until-aug-2026")).toMatchObject({
      status: "matches-ceiling",
      ceiling: 15_000,
      expectedOnCeiling: 1_800,
    });
    // September: 1800 × 16/30 + 3000 × 14/30 = 960 + 1400 = 2360.
    expect(checkPf({ ...wage, employeePf: 2_360 }, "sep-2026").status).toBe("matches-ceiling");
  });

  it("recognises full-wage, both, neither and missing", () => {
    expect(checkPf({ ...wage, employeePf: 3_600 }, "from-oct-2026").status).toBe("matches-full");
    expect(checkPf({ basic: 10_000, employeePf: 1_200 }, "from-oct-2026").status).toBe("matches-both");
    expect(checkPf({ ...wage, employeePf: 2_000 }, "from-oct-2026").status).toBe("differs");
    expect(checkPf(wage, "from-oct-2026").status).toBe("not-deducted");
  });
});

describe("comparing two payslips", () => {
  it("lists changes per component", () => {
    const rows = comparePayslips(EXAMPLE_PREVIOUS_PAYSLIP, EXAMPLE_CURRENT_PAYSLIP);
    const row = (field: string) => rows.find((r) => r.field === field);
    expect(row("arrears")).toMatchObject({ previous: 0, current: 5_000, change: 5_000, percent: null });
    // 8100 - 7345 = 755.
    expect(row("incomeTax")?.change).toBe(755);
    // 5000 / 120000 = 4.1667%.
    expect(row("grossPay")?.percent).toBeCloseTo(4.1667, 3);
    expect(row("basic")?.change).toBe(0);
    expect(row("da")).toBeUndefined();
  });
});

describe("form input", () => {
  it("parses Indian grouping and rejects negative, huge and non-numeric input", () => {
    const form = { ...toPayslipForm(), basic: "1,00,000", hra: "-1", da: "20000000000", bonus: "abc", netPay: "0" };
    const { values, errors } = readPayslipForm(form);
    expect(values).toEqual({ basic: 100_000, netPay: 0 });
    expect(Object.keys(errors).sort()).toEqual(["bonus", "da", "hra"]);
  });
});

const SAMPLE_TEXT = `Employee Name: Test Person
PAN: ABCDE1234F
Aadhaar: 2345 6789 0123
UAN: 100123456789
Bank A/c No: 123456789012
Email: test.person@example.com
Mobile: +91 98765 43210
Pay slip for Dec 2026
Basic Salary        ₹ 60,000.00     Provident Fund      3,000
House Rent Allowance 24,000         Professional Tax    200
Special Allowance    36,000         Income Tax (TDS)    8,100
Arrears (Apr-26)     5,000
Gross Earnings     1,25,000         Total Deductions  11,300
Net Pay   Rs. 1,13,700/-
Paid Days 31`;

describe("payslip text parsing", () => {
  it("reads a two-column payslip", () => {
    expect(parsePayslipText(SAMPLE_TEXT).values).toEqual({
      basic: 60_000,
      employeePf: 3_000,
      hra: 24_000,
      professionalTax: 200,
      specialAllowance: 36_000,
      incomeTax: 8_100,
      arrears: 5_000,
      grossPay: 125_000,
      netPay: 113_700,
    });
  });

  it("never returns identifiers or the raw text", () => {
    const parsed = parsePayslipText(SAMPLE_TEXT);
    const output = JSON.stringify(parsed);
    for (const secret of [
      "ABCDE1234F",
      "2345 6789",
      "100123456789",
      "123456789012",
      "test.person",
      "98765",
      "Test Person",
    ]) {
      expect(output).not.toContain(secret);
    }
    expect(parsed.masked).toMatchObject({ PAN: 1, UAN: 1, email: 1, "bank account": 1, "phone number": 1 });
    expect(parsed.masked["Aadhaar or 12-digit ID"]).toBe(1);
  });

  it("masks identifiers on unlabelled lines but keeps amount columns", () => {
    expect(maskSensitive("2345 6789 0123").text).toBe("[ID hidden]");
    expect(maskSensitive("ref,234567890123").text).toBe("ref,[ID hidden]");
    expect(maskSensitive("9876543210").text).toBe("[phone hidden]");
    expect(maskSensitive("A/c XXXXXX1234").text).not.toContain("1234");
    expect(maskSensitive("Basic 5000 5000 6000").text).toBe("Basic 5000 5000 6000");
    expect(maskSensitive("Basic 75000 75000").text).toBe("Basic 75000 75000");
  });

  it("reads CSV, ignores day counts and keeps employer PF separate", () => {
    const parsed = parsePayslipText(
      '"Component","Amount"\n"Basic","50,000"\n"HRA","20,000"\nPF,3000\n"Employer PF","3,000"\nLOP Days,2\nNet Salary,"67,000"'
    );
    expect(parsed.values).toEqual({ basic: 50_000, hra: 20_000, employeePf: 3_000, employerPf: 3_000, netPay: 67_000 });
    expect(parsePayslipText("Basic,50,000").values.basic).toBe(50_000);
  });

  it("handles synonyms, sums, percentages and ignored labels", () => {
    const parsed = parsePayslipText(
      [
        "Conveyance Allowance 1,600",
        "Medical Allowance 1,250",
        "Basic Arrears 2,000",
        "P.F. @ 12% 1,800",
        "PF Wages 25,000",
        "PF Number: 12345",
        "Basic - 15,000",
      ].join("\n")
    );
    expect(parsed.values).toEqual({ otherAllowances: 2_850, arrears: 2_000, employeePf: 1_800, basic: 15_000 });
  });

  it("strips month stamps without eating amounts, and skips annual tax lines", () => {
    const parsed = parsePayslipText(
      [
        "Other Deductions 2030",
        "Arrears Apr 2026 1,000",
        "Bonus Mar'26 5,000",
        "Total Income Tax 88,140",
        "TDS 7,345",
      ].join("\n")
    );
    expect(parsed.values).toEqual({ otherDeductions: 2_030, arrears: 1_000, bonus: 5_000, incomeTax: 7_345 });
  });

  it("does not fill negative amounts and warns about several columns", () => {
    const negative = parsePayslipText("Arrears -1,500");
    expect(negative.values.arrears).toBeUndefined();
    expect(negative.warnings.join(" ")).toContain("negative");
    const columns = parsePayslipText("Basic 50,000 50,000 6,00,000");
    expect(columns.values.basic).toBe(50_000);
    expect(columns.warnings.join(" ")).toContain("More than one amount");
  });

  it("recognises nothing in unrelated or empty text", () => {
    expect(parsePayslipText("").values).toEqual({});
    expect(parsePayslipText("hello\nworld").matches).toEqual([]);
  });
});

describe("text file validation", () => {
  it("accepts UTF-8 and UTF-16 text in .txt or .csv", () => {
    expect(readPayslipTextFile("a.csv", bytes("\uFEFFBasic,100"))).toEqual({ ok: true, text: "Basic,100" });
    expect(readPayslipTextFile("a.TXT", new Uint8Array([0xff, 0xfe, 0x41, 0x00]))).toEqual({ ok: true, text: "A" });
  });

  it("rejects PDF, images and binary content with a clear reason", () => {
    for (const [name, data] of [
      ["slip.pdf", bytes("%PDF-1.7")],
      ["slip.txt", bytes("%PDF-1.7")],
      ["slip.png", new Uint8Array([0x89, 0x50, 0x4e, 0x47])],
      ["slip.csv", new Uint8Array([0x50, 0x4b, 0x03, 0x04])],
    ] as const) {
      const result = readPayslipTextFile(name, data);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain("not supported");
    }
    expect(readPayslipTextFile("a.txt", new Uint8Array([0x41, 0x00, 0x42])).ok).toBe(false);
    expect(readPayslipTextFile("a.txt", new Uint8Array([0xc3, 0x28])).ok).toBe(false);
    expect(readPayslipTextFile("a.json", bytes("{}")).ok).toBe(false);
    expect(readPayslipTextFile("a.txt", new Uint8Array()).ok).toBe(false);
  });

  it("enforces the 200 KB limit at the boundary", () => {
    expect(readPayslipTextFile("a.txt", new Uint8Array(MAX_PAYSLIP_FILE_BYTES).fill(0x41)).ok).toBe(true);
    expect(readPayslipTextFile("a.txt", new Uint8Array(MAX_PAYSLIP_FILE_BYTES + 1).fill(0x41)).ok).toBe(false);
  });
});
