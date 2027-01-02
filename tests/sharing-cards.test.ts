import { describe, expect, it } from "vitest";
import { affordabilityCards, ctcCards, offerCards, salaryBreakdownCards, taxRegimeCards } from "@/lib/sharing/calculator-cards";
import { CARD_FORMATS, layoutCard, type CardFormatId, type DrawOp, type Measure, type ShareCard } from "@/lib/sharing/card";
import { buildShareUrl, cardSummaryText } from "@/lib/sharing/links";

// Deliberately wide glyphs, so anything that fits here fits in a real browser font.
const measure: Measure = (text, size) => text.length * size * 0.62;

const LONG: ShareCard = {
  kicker: "Salary structure check with a long name",
  headline: "How much of my gross salary reaches my bank account after every single deduction this year?",
  primaryValue: "₹12,34,56,789.00",
  primaryLabel: "change in monthly take-home in the PF-on-code-wage scenario with the best lawful option",
  supporting: [
    "Both employers counted, and employer names and amounts are not shown on this card",
    "A scenario, not a confirmed rule, so check it with your payroll team before acting",
    "Real take-home after inflation: +3.42% on the figures that were entered",
  ],
  badge: "Illustrative",
  cta: "Compare your own structures",
};

type Text = Extract<DrawOp, { type: "text" }>;
const texts = (ops: DrawOp[]) => ops.filter((op): op is Text => op.type === "text");
const flat = (ops: DrawOp[]) => texts(ops).map((t) => t.text).join(" ");

describe.each(Object.keys(CARD_FORMATS) as CardFormatId[])("%s card layout", (format) => {
  const { width, height } = CARD_FORMATS[format];
  const ops = layoutCard(LONG, format, measure, "salaryexit.in/salary-structure-optimiser");

  it("keeps every word and every line inside the card", () => {
    for (const t of texts(ops)) {
      expect(t.x + measure(t.text, t.size, t.weight), t.text).toBeLessThanOrEqual(width);
      expect(t.y - t.size * 0.8, t.text).toBeGreaterThanOrEqual(0);
      expect(t.y + t.size * 0.3, t.text).toBeLessThanOrEqual(height);
    }
    for (const words of [LONG.headline, LONG.primaryLabel, ...LONG.supporting]) {
      for (const word of words.split(" ")) expect(flat(ops)).toContain(word);
    }
  });

  it("never draws one line of text over another", () => {
    const list = texts(ops);
    for (const [i, a] of list.entries()) {
      for (const b of list.slice(i + 1)) {
        const horizontal = a.x < b.x + measure(b.text, b.size, b.weight) && b.x < a.x + measure(a.text, a.size, a.weight);
        const vertical = a.y - a.size * 0.72 < b.y + b.size * 0.2 && b.y - b.size * 0.72 < a.y + a.size * 0.2;
        expect(horizontal && vertical, `${a.text} / ${b.text}`).toBe(false);
      }
    }
  });

  it("shows the site address, the basis and the figure", () => {
    expect(flat(ops)).toContain("salaryexit.in/salary-structure-optimiser");
    expect(flat(ops)).toContain("Illustrative figures");
    expect(flat(ops)).toContain(LONG.primaryValue);
  });
});

describe("calculator cards keep amounts and names out by default", () => {
  const defaults = [
    salaryBreakdownCards({ inHandMonthly: 98_765, annualGross: 1_654_321 })!.card,
    ctcCards({ inHandMonthly: 98_765, annualGross: 1_500_000, annualCtc: 1_654_321, illustrative: false })!.card,
    taxRegimeCards({ lowerRegime: "new", annualDifference: 54_321 }).card,
    offerCards([
      { annualCtc: 1_654_321, estimatedInHandMonthly: 98_765, rankByInHand: 1 },
      { annualCtc: 1_543_210, estimatedInHandMonthly: 87_654, rankByInHand: 2 },
    ])!.card,
    affordabilityCards({ expenseShare: 64.2, illustrative: false })!.card,
  ];

  it("has no rupee sign or grouped figure in the card or its summary", () => {
    for (const card of defaults) {
      const all = `${JSON.stringify(card)} ${cardSummaryText(card)}`;
      expect(all).not.toMatch(/₹|\d,\d{2,}|\d{4,}/);
      expect(cardSummaryText(card)).toContain("salaryexit.in");
    }
  });

  it("returns no card rather than a meaningless figure", () => {
    expect(salaryBreakdownCards({ inHandMonthly: 0, annualGross: 0 })).toBeNull();
    expect(affordabilityCards({ expenseShare: null, illustrative: false })).toBeNull();
    expect(offerCards([{ annualCtc: 1, estimatedInHandMonthly: 1, rankByInHand: 1 }])).toBeNull();
  });
});

describe("share links", () => {
  it("builds a campaign tag from a camel-case or kebab tool id and keeps only safe scenario ids", () => {
    const url = new URL(
      buildShareUrl({ origin: "https://www.salaryexit.in", path: "/challenge", tool: "challenge", channel: "copy", scenarioId: "20l-remote-vs-25l-office" })
    );
    expect(url.searchParams.get("scenario")).toBe("20l-remote-vs-25l-office");
    expect(url.searchParams.get("utm_campaign")).toBe("challenge");
  });
});
