import { describe, expect, it } from "vitest";
import { sanitizeParams } from "@/lib/analytics/events";
import {
  applyEdits,
  CHALLENGE_SCENARIOS,
  challengeShareCard,
  evaluateChallenge,
  explainChallenge,
  getChallenge,
} from "@/lib/financial/relocation/challenges";
import { buildShareUrl } from "@/lib/sharing/links";

/*
 * Hand-computed monthly take-home (CTC, new regime, PT 2,500/year, PF 3,000/month,
 * fixed gross = CTC − 36,000 employer PF − CTC × 0.4 × 15/312 gratuity):
 *   ₹15 LPA → 1,09,105.82   ₹18 LPA → 1,29,564.38
 *   ₹20 LPA → 1,42,510.54   ₹25 LPA → 1,73,398.59
 */
const scenario = (id: string) => getChallenge(id)!;

describe("scenario allowlist", () => {
  it("has exactly the four predefined ids", () => {
    expect(CHALLENGE_SCENARIOS.map((s) => s.id)).toEqual([
      "15l-pune-vs-18l-blr",
      "20l-remote-vs-25l-office",
      "variable-30-vs-fixed-20",
      "joining-bonus-vs-fixed",
    ]);
  });

  it("rejects invalid ids", () => {
    for (const id of ["", "nope", "__proto__", "toString", "15L-PUNE-VS-18L-BLR", "15l-pune-vs-18l-blr "]) {
      expect(getChallenge(id), id).toBeNull();
    }
  });

  it("keeps ids safe for share links and analytics", () => {
    for (const { id } of CHALLENGE_SCENARIOS) {
      expect(sanitizeParams({ scenario_id: id })).toEqual({ scenario_id: id });
      const url = buildShareUrl({ origin: "https://example.com", path: "/challenge", tool: "challenge", channel: "copy", scenarioId: id });
      expect(new URL(url).searchParams.get("scenario")).toBe(id);
    }
  });
});

describe("golden results", () => {
  it("Pune beats Bengaluru once rent and commute are counted", () => {
    // A: costs 22,000 + 25,000 + 2,600 = 49,600 → 59,505.82 × 12 = 7,14,069.85
    // B: costs 40,000 + 28,000 + 3,900 = 71,900 → 57,664.38 × 12 = 6,91,972.62
    const result = evaluateChallenge(scenario("15l-pune-vs-18l-blr"));
    expect(result.a.monthlyTakeHome).toBeCloseTo(109_105.82, 2);
    expect(result.a.yearOne).toBeCloseTo(714_069.85, 1);
    expect(result.b.monthlyCosts).toBeCloseTo(71_900, 2);
    expect(result.b.yearOne).toBeCloseTo(691_972.62, 1);
    expect(result.winner).toBe("a");
    expect(result.difference).toBeCloseTo(22_097.23, 1);
  });

  it("remote narrowly beats five office days", () => {
    // A: 1,42,510.54 − 48,000 = 94,510.54 → 11,34,126.46
    // B: 1,73,398.59 − (38,000 + 34,000 + 8,666.67) = 92,731.92 → 11,12,783.08
    const result = evaluateChallenge(scenario("20l-remote-vs-25l-office"));
    expect(result.a.yearOne).toBeCloseTo(1_134_126.46, 1);
    expect(result.b.yearOne).toBeCloseTo(1_112_783.08, 1);
    expect(result.winner).toBe("a");
  });

  it("the fixed 20% hike wins at 50% payout but loses at 100%", () => {
    // A: fixed 14,76,500; take-home 1,12,013.83; variable 2,00,000 − 31,278 tax = 1,68,722
    //    year = (1,12,013.83 − 55,000) × 12 + 1,68,722 = 8,52,888
    // B: (1,29,564.38 − 55,000) × 12 = 8,94,772.62
    // A at 100%: net variable 4,00,000 − 72,878 = 3,27,122 → 10,11,288
    const base = scenario("variable-30-vs-fixed-20");
    const result = evaluateChallenge(base);
    expect(result.a.variableNet).toBeCloseTo(168_722, 2);
    expect(result.a.yearOne).toBeCloseTo(852_888, 1);
    expect(result.b.yearOne).toBeCloseTo(894_772.62, 1);
    expect(result.winner).toBe("b");

    const full = evaluateChallenge(applyEdits(base, { a: { payoutPercent: 100 } }));
    expect(full.a.yearOne).toBeCloseTo(1_011_288, 1);
    expect(full.winner).toBe("a");
    expect(evaluateChallenge(applyEdits(base, { a: { payoutPercent: 0 } })).a.yearOne).toBeCloseTo(684_166, 1);
  });

  it("the joining bonus wins year one only", () => {
    // Bonus 2,00,000 in the 20% slab: tax 41,600 → 1,58,400.
    // A year one = 8,94,772.62 + 1,58,400 = 10,53,172.62
    // B = (1,42,510.54 − 55,000) × 12 = 10,50,126.46
    const result = evaluateChallenge(scenario("joining-bonus-vs-fixed"));
    expect(result.a.bonusNet).toBeCloseTo(158_400, 2);
    expect(result.a.yearOne).toBeCloseTo(1_053_172.62, 1);
    expect(result.b.yearOne).toBeCloseTo(1_050_126.46, 1);
    expect(result.winner).toBe("a");
    expect(result.difference).toBeCloseTo(3_046.16, 1);
    expect(result.b.laterYear).toBeGreaterThan(result.a.laterYear);
    expect(explainChallenge(scenario("joining-bonus-vs-fixed")).join(" ")).toContain("Option B leaves about ₹1,55,354 more");
  });
});

describe("editing and sharing", () => {
  it("recomputes with an edited rent without changing the predefined scenario", () => {
    // B rent 30,000: 67,664.38 × 12 = 8,11,972.62
    const base = scenario("15l-pune-vs-18l-blr");
    const edited = evaluateChallenge(applyEdits(base, { b: { monthlyRent: 30_000 } }));
    expect(edited.b.yearOne).toBeCloseTo(811_972.62, 1);
    expect(edited.winner).toBe("b");
    expect(base.b.monthlyRent).toBe(40_000);
  });

  it("handles zero costs and ties", () => {
    const base = scenario("joining-bonus-vs-fixed");
    const same = { ...base, a: base.b };
    expect(evaluateChallenge(same).winner).toBe("tie");
    const free = applyEdits(base, { b: { monthlyRent: 0 } });
    expect(evaluateChallenge(free).b.monthlySurplus).toBeCloseTo(142_510.54 - 30_000, 2);
  });

  it("explains every scenario and never reveals the answer on the card", () => {
    for (const item of CHALLENGE_SCENARIOS) {
      expect(explainChallenge(item).length).toBeGreaterThanOrEqual(3);
      const card = challengeShareCard(item);
      expect(card.badge).toBe("Illustrative");
      expect(JSON.stringify(card)).not.toMatch(/₹|Pune|Bengaluru|Option A|Option B/);
    }
  });
});
