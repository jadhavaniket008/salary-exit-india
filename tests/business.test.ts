import { describe, expect, it, vi } from "vitest";
import {
  buildBreakdownResponse,
  createApiLimiter,
  handleSalaryBreakdown,
  validateApiBody,
  API_MAX_BODY_BYTES,
  API_RATE_LIMIT,
  type ApiConfig,
} from "@/lib/business/api";
import { hashApiKey, matchApiKey, parseKeyHashes, readBearerToken } from "@/lib/business/api-auth";
import {
  csvCell,
  CSV_MAX_BYTES,
  CSV_MAX_ROWS,
  evaluateOfferCsv,
  exportBulkCsv,
  parseCsv,
  SAMPLE_CSV,
} from "@/lib/business/csv";
import { computeOffer, explainOffer, validateOfferFields, type OfferFields } from "@/lib/business/offer";
import { createRateLimiter } from "@/lib/business/rate-limit";

/*
 * Golden case: fixed CTC 18,00,000; variable 1,80,000; bonus 1,00,000; Basic 40%.
 *   Basic 7,20,000 → monthly 60,000, above the 25,000 ceiling → employer PF 3,000 × 12 = 36,000.
 *   Gratuity 7,20,000 × 15/26/12 = 34,615.3846. Fixed gross 17,29,384.6154.
 * New regime, fixed pay: taxable 16,54,384.6154 (less 75,000).
 *   20,000 (4–8L) + 40,000 (8–12L) + 60,000 (12–16L) + 20% × 54,384.6154 = 1,30,876.9231; + 4% cess = 1,36,112.
 *   Monthly: 1,44,115.3846 − 3,000 − 208.3333 − 11,342.6667 = 1,29,564.3846.
 * With variable: taxable 18,34,384.6154 → 1,20,000 + 46,876.9231 = 1,66,876.9231 → 1,73,552.
 *   Variable tax 37,440 → net 1,42,560.
 * With bonus too: taxable 19,34,384.6154 → 1,86,876.9231 → 1,94,352. Bonus tax 20,800 → net 79,200.
 *   First year: 1,29,564.3846 × 12 + 1,42,560 + 79,200 = 17,76,532.6154.
 */
const NEW_REGIME = { fixedCtc: 1_800_000, variablePay: 180_000, joiningBonus: 100_000, basicSharePercent: 40, regime: "new" as const };

const fields = (patch: Partial<OfferFields> = {}): OfferFields => ({
  roleTitle: "Analyst",
  fixedCtc: "1800000",
  variablePay: "",
  joiningBonus: "",
  basicSharePercent: "40",
  regime: "new",
  ...patch,
});

describe("offer engine", () => {
  it("matches the hand-computed new regime case", () => {
    const r = computeOffer(NEW_REGIME);
    expect(r.employerPf).toBeCloseTo(36_000, 2);
    expect(r.gratuity).toBeCloseTo(34_615.38, 2);
    expect(r.fixedGross).toBeCloseTo(1_729_384.62, 2);
    expect(r.monthlyTax).toBeCloseTo(11_342.67, 2);
    expect(r.monthlyTakeHome).toBeCloseTo(129_564.38, 2);
    expect(r.variableTax).toBeCloseTo(37_440, 2);
    expect(r.variableNet).toBeCloseTo(142_560, 2);
    expect(r.joiningBonusTax).toBeCloseTo(20_800, 2);
    expect(r.joiningBonusNet).toBeCloseTo(79_200, 2);
    expect(r.annualTax).toBeCloseTo(194_352, 2);
    expect(r.firstYearCash).toBeCloseTo(1_776_532.62, 2);
  });

  /*
   * Old regime, fixed CTC 12,00,000, Basic 40%: fixed gross 11,40,923.0769.
   * Employee PF in the Tax Year: 1,800 × 5 + (1,800 × 16/30 + 3,000 × 14/30) + 3,000 × 6 = 29,360.
   * Taxable 11,40,923.0769 − 50,000 − 29,360 − 2,500 professional tax = 10,59,063.0769.
   * Tax 12,500 + 1,00,000 + 30% × 59,063.0769 = 1,30,218.9231; + cess = 1,35,427.68.
   * Monthly 95,076.9231 − 3,000 − 208.3333 − 11,285.64 = 80,582.95.
   */
  it("matches the hand-computed old regime case", () => {
    const r = computeOffer({ fixedCtc: 1_200_000, variablePay: 0, joiningBonus: 0, basicSharePercent: 40, regime: "old" });
    expect(r.monthlyTakeHome).toBeCloseTo(80_582.95, 2);
    expect(r.annualTax).toBeCloseTo(135_427.68, 2);
  });

  it("handles zero extras and very high values", () => {
    const zero = computeOffer({ ...NEW_REGIME, variablePay: 0, joiningBonus: 0 });
    expect(zero.variableNet).toBe(0);
    expect(zero.joiningBonusNet).toBe(0);
    const high = computeOffer({ ...NEW_REGIME, fixedCtc: 10_000_000_000, variablePay: 10_000_000_000 });
    expect(Number.isFinite(high.firstYearCash)).toBe(true);
    expect(high.monthlyTakeHome).toBeGreaterThan(0);
  });

  it("validates fields strictly with per-field messages", () => {
    expect(validateOfferFields(fields()).ok).toBe(true);
    expect(validateOfferFields(fields({ fixedCtc: "₹18,00,000" })).ok).toBe(true);
    expect(validateOfferFields(fields({ fixedCtc: "100000", basicSharePercent: "80" })).ok).toBe(true);
    for (const bad of ["", "99999", "-1", "1e6", "0x20000", "18,0,0000", "abc", "10000000001"]) {
      const result = validateOfferFields(fields({ fixedCtc: bad }));
      expect(result.ok, bad).toBe(false);
    }
    const result = validateOfferFields(
      fields({ roleTitle: " ", variablePay: "-5", basicSharePercent: "81", regime: "flat" })
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(["basicSharePercent", "regime", "roleTitle", "variablePay"]);
    }
    expect(validateOfferFields(fields({ roleTitle: "x".repeat(81) })).ok).toBe(false);
    expect(validateOfferFields(fields({ roleTitle: "a\nb" })).ok).toBe(false);
  });

  it("explains variable pay and joining bonus only when present", () => {
    const input = { roleTitle: "Analyst", ...NEW_REGIME };
    expect(explainOffer(input, computeOffer(input))).toHaveLength(4);
    const plain = { ...input, variablePay: 0, joiningBonus: 0 };
    expect(explainOffer(plain, computeOffer(plain))).toHaveLength(2);
  });
});

const HEADER = "role_title,fixed_ctc,variable_annual,joining_bonus,basic_share_percent,regime";

describe("bulk CSV", () => {
  it("evaluates the fictional sample without errors", () => {
    const bulk = evaluateOfferCsv(SAMPLE_CSV);
    expect(bulk.ok && bulk.rows.length).toBe(4);
    expect(bulk.ok && bulk.rows.every((r) => r.ok)).toBe(true);
  });

  it("parses quotes, CRLF, BOM and column order", () => {
    expect(parseCsv('a,"b,""c"""\r\n"d\ne",f\r\n')).toEqual({ ok: true, records: [["a", 'b,"c"'], ["d\ne", "f"]] });
    const bulk = evaluateOfferCsv('\uFEFFregime,basic_share_percent,joining_bonus,variable_annual,fixed_ctc,role_title\r\nnew,40,100000,180000,"18,00,000",Analyst\r\n');
    expect(bulk.ok).toBe(true);
    if (bulk.ok && bulk.rows[0].ok) expect(bulk.rows[0].result.firstYearCash).toBeCloseTo(1_776_532.62, 2);
    else throw new Error("expected a valid row");
  });

  it("reports errors per row using spreadsheet row numbers", () => {
    const bulk = evaluateOfferCsv(`${HEADER}\nA,1800000,,,40,new\n\nB,-1,,,40,new\nC,1800000,40,new`);
    expect(bulk.ok).toBe(true);
    if (!bulk.ok) return;
    expect(bulk.rows.map((r) => [r.row, r.ok])).toEqual([[2, true], [4, false], [5, false]]);
    expect(bulk.rows[1].ok === false && bulk.rows[1].errors).toEqual(["Fixed CTC cannot be negative."]);
  });

  it("rejects bad files", () => {
    const bad = [
      "",
      HEADER,
      "role_title,fixed_ctc\nA,1800000",
      `${HEADER},gender\nA,1800000,,,40,new,x`,
      `${HEADER},regime\nA,1800000,,,40,new,new`,
      `${HEADER}\n"A,1800000,,,40,new`,
      `${HEADER}\nA"B,1800000,,,40,new`,
      `${HEADER}\n"A"B,1800000,,,40,new`,
      `${HEADER}\n\u0000`,
    ];
    for (const text of bad) expect(evaluateOfferCsv(text).ok, JSON.stringify(text)).toBe(false);
  });

  it("enforces the row and size limits at the boundary", () => {
    const build = (n: number) => [HEADER, ...Array.from({ length: n }, () => "A,1800000,,,40,new")].join("\n");
    expect(evaluateOfferCsv(build(CSV_MAX_ROWS)).ok).toBe(true);
    expect(evaluateOfferCsv(build(CSV_MAX_ROWS + 1)).ok).toBe(false);
    // Multi-byte characters count by bytes, not characters.
    const wide = `${HEADER}\n${"₹".repeat(Math.ceil(CSV_MAX_BYTES / 3))}`;
    expect(wide.length).toBeLessThan(CSV_MAX_BYTES);
    expect(evaluateOfferCsv(wide)).toEqual({ ok: false, error: "The CSV is larger than 200 KB." });
  });

  it("neutralises formula injection but keeps numbers numeric", () => {
    for (const start of ["=", "+", "-", "@", "\t", "\r"]) {
      expect(csvCell(`${start}cmd`)).toBe(`"'${start}cmd"`);
    }
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(1800000)).toBe("1800000");
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    const bulk = evaluateOfferCsv(`${HEADER}\n"=HYPERLINK(""x"")",1800000,180000,100000,40,new\nbad,0,,,40,new`);
    if (!bulk.ok) throw new Error(bulk.error);
    const lines = exportBulkCsv(bulk.rows).split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1].startsWith(`2,"'=HYPERLINK(""x"")",1800000,180000,100000,40,"new",`)).toBe(true);
    expect(lines[1].endsWith(",129564,142560,79200,1776533")).toBe(true);
  });
});

const KEY = "test-key-one";
const OTHER = "test-key-two";
const config = (patch: Partial<ApiConfig> = {}): ApiConfig => ({
  keyHashes: `${hashApiKey(KEY)}, ${hashApiKey(OTHER)}`,
  pilotEnabled: true,
  limiter: createApiLimiter(),
  now: 0,
  ...patch,
});

function call(body: unknown = { fixedCtc: 1_800_000, regime: "new" }, init: { key?: string | null; type?: string } = {}) {
  const headers: Record<string, string> = { "Content-Type": init.type ?? "application/json" };
  if (init.key !== null) headers.Authorization = `Bearer ${init.key ?? KEY}`;
  return new Request("https://example.test/api/v1/salary-breakdown", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("API auth and limits", () => {
  it("accepts only SHA-256 hex entries and matches by hash", () => {
    expect(parseKeyHashes(` ${hashApiKey(KEY).toUpperCase()} ,plain-key,,abc`)).toEqual([hashApiKey(KEY)]);
    expect(parseKeyHashes(undefined)).toEqual([]);
    expect(matchApiKey(KEY, [hashApiKey(OTHER), hashApiKey(KEY)])).toBe(hashApiKey(KEY));
    expect(matchApiKey(hashApiKey(KEY), [hashApiKey(KEY)])).toBeNull();
    expect(matchApiKey(null, [hashApiKey(KEY)])).toBeNull();
    expect(readBearerToken("Bearer abc")).toBe("abc");
    expect(readBearerToken("Basic abc")).toBeNull();
    expect(readBearerToken(`Bearer ${"a".repeat(257)}`)).toBeNull();
  });

  it("limits per key within a window", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    expect(limiter.check("a", 0).allowed).toBe(true);
    expect(limiter.check("a", 1).remaining).toBe(0);
    expect(limiter.check("a", 500)).toMatchObject({ allowed: false, retryAfterSeconds: 1 });
    expect(limiter.check("b", 500).allowed).toBe(true);
    expect(limiter.check("a", 1000).allowed).toBe(true);
  });

  it("is disabled without the flag or a valid hash", async () => {
    for (const patch of [{ pilotEnabled: false }, { keyHashes: undefined }, { keyHashes: "not-a-hash" }]) {
      const res = await handleSalaryBreakdown(call(), config(patch));
      expect(res.status).toBe(503);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("requires a current key; removing a hash revokes it", async () => {
    expect((await handleSalaryBreakdown(call(undefined, { key: null }), config())).status).toBe(401);
    expect((await handleSalaryBreakdown(call(undefined, { key: "wrong" }), config())).status).toBe(401);
    expect((await handleSalaryBreakdown(call(undefined, { key: OTHER }), config())).status).toBe(200);
    const revoked = config({ keyHashes: hashApiKey(KEY) });
    expect((await handleSalaryBreakdown(call(undefined, { key: OTHER }), revoked)).status).toBe(401);
  });

  it("returns a no-store breakdown and logs nothing", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m));
    const res = await handleSalaryBreakdown(call(NEW_REGIME), config());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const json = await res.json();
    expect(json.monthly.takeHome).toBe(129_564);
    expect(json.annual.incomeTax).toBe(194_352);
    expect(json.annual.firstYearCashAfterTax).toBe(1_776_533);
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    }
  });

  it("validates media type, size, JSON and fields", async () => {
    const status = async (request: Request) => (await handleSalaryBreakdown(request, config())).status;
    expect(await status(call(undefined, { type: "text/plain" }))).toBe(415);
    expect(await status(call(`{"x":"${"a".repeat(API_MAX_BODY_BYTES)}"}`))).toBe(413);
    expect(await status(call("{"))).toBe(400);
    expect(await status(call("[]"))).toBe(400);
    const res = await handleSalaryBreakdown(call({ fixedCtc: "1800000", regime: "new", name: "x" }), config());
    expect(res.status).toBe(400);
    expect((await res.json()).error.details.map((d: { field: string }) => d.field)).toEqual(["name", "fixedCtc"]);
    expect(validateApiBody(JSON.parse('{"__proto__":1,"fixedCtc":1800000,"regime":"new"}')).ok).toBe(false);
    expect(validateApiBody({ fixedCtc: 1_800_000, regime: "new", variablePay: -1 }).ok).toBe(false);
    expect(validateApiBody({ fixedCtc: 1_800_000, regime: "new", joiningBonus: null }).ok).toBe(false);
    const defaults = validateApiBody({ fixedCtc: 1_800_000, regime: "new" });
    expect(defaults.ok && defaults.value).toMatchObject({ variablePay: 0, joiningBonus: 0, basicSharePercent: 40 });
  });

  it("returns 429 with Retry-After after the limit", async () => {
    const shared = config();
    for (let i = 0; i < API_RATE_LIMIT; i++) {
      expect((await handleSalaryBreakdown(call(), shared)).status).toBe(200);
    }
    const res = await handleSalaryBreakdown(call(), shared);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
    expect((await handleSalaryBreakdown(call(undefined, { key: OTHER }), shared)).status).toBe(200);
  });

  it("documents the same numbers the engine returns", () => {
    expect(buildBreakdownResponse(NEW_REGIME).monthly.takeHome).toBe(129_564);
  });
});
