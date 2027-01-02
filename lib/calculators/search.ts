/**
 * Smallest amount (in whole rupees) whose take-home reaches the target.
 *
 * Take-home is not strictly increasing: it dips just above the new-regime rebate
 * limit and the surcharge thresholds (marginal relief plus 4% cess), and drops
 * sharply above the old-regime rebate limit. A plain binary search can therefore
 * return a later crossing, so the window below its answer is scanned as well.
 */
export function smallestAmountMeeting(
  takeHome: (amount: number) => number,
  target: number,
  ceiling = 1_000_000_000
): number | null {
  if (takeHome(ceiling) < target) return null;
  const bisect = (from: number, to: number) => {
    let low = from;
    let high = to;
    for (let i = 0; i < 60; i++) {
      const mid = (low + high) / 2;
      if (takeHome(mid) < target) low = mid;
      else high = mid;
    }
    return high;
  };
  const first = bisect(0, ceiling);
  const window = Math.max(500_000, first * 0.1);
  const step = window / 1000;
  for (let x = Math.max(0, first - window); x < first; x += step) {
    if (takeHome(x) >= target) return Math.ceil(bisect(Math.max(0, x - step), x) - 0.001);
  }
  return Math.ceil(first - 0.001);
}
