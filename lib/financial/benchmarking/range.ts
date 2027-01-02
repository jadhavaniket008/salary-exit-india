/** Position of an offer within a range the user supplies. This is not a percentile. */

export type RangeInput = { offer: number; low: number; high: number };

export type RangeComparison = {
  position: "below" | "within" | "above";
  midpoint: number;
  /** 0 = bottom of range, 100 = top; outside 0–100 when outside. Null when low equals high. */
  positionPercent: number | null;
  /** Each gap is offer minus the reference: negative means the offer is short of it. */
  gapToLow: number;
  gapToMidpoint: number;
  gapToHigh: number;
};

export type RangeResult = { ok: true; comparison: RangeComparison } | { ok: false; error: string };

export function compareWithRange({ offer, low, high }: RangeInput): RangeResult {
  if (![offer, low, high].every((n) => Number.isFinite(n) && n > 0)) {
    return { ok: false, error: "Enter an offer and both ends of the range as amounts above zero." };
  }
  if (high < low) return { ok: false, error: "The top of the range cannot be lower than the bottom." };
  const midpoint = (low + high) / 2;
  return {
    ok: true,
    comparison: {
      position: offer < low ? "below" : offer > high ? "above" : "within",
      midpoint,
      positionPercent: high === low ? null : ((offer - low) / (high - low)) * 100,
      gapToLow: offer - low,
      gapToMidpoint: offer - midpoint,
      gapToHigh: offer - high,
    },
  };
}
