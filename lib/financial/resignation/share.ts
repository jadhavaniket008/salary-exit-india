import type { ShareCard } from "@/lib/sharing/card";
import { formatRunway, type ResignationPlan, type Runway } from "./engine";

function headlineValue(runway: Runway): { value: string; label: string } {
  if (runway.kind === "exhausted") {
    return { value: formatRunway(runway), label: "estimated runway in the expected case" };
  }
  if (runway.kind === "beyondHorizon") {
    return { value: "10+ years", label: "estimated runway in the expected case" };
  }
  return { value: "Ongoing", label: "while expected income covers monthly expenses" };
}

/** Share card with runway durations only: no amounts, balances, savings or dates. */
export function resignationShareCard(plan: ResignationPlan, illustrative: boolean): ShareCard {
  const { value, label } = headlineValue(plan.scenarios.expected.runway);
  return {
    kicker: "Resignation runway",
    headline: "What if I quit today?",
    primaryValue: value,
    primaryLabel: label,
    supporting: [
      `Confirmed cash only: ${formatRunway(plan.scenarios.conservative.runway)}`,
      `Stress case: ${formatRunway(plan.scenarios.stress.runway)}`,
      "Amounts are not shown",
    ],
    badge: illustrative ? "Illustrative" : "Estimate",
    cta: "Check your runway",
  };
}
