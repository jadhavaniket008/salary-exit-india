"use client";

import { useSearchParams } from "next/navigation";
import { CtcToInHandCalculatorClient } from "@/components/calculators/clients/CtcToInHandCalculatorClient";
import { resolveSalaryExamplePrefill } from "@/lib/growth/lpa12-entry";

/** Reads `?example=` on the client so the calculator page can stay statically prerendered. */
export function CtcToInHandCalculatorFromQuery() {
  const example = useSearchParams().get("example") ?? undefined;
  return <CtcToInHandCalculatorClient initialPrefill={resolveSalaryExamplePrefill(example)} />;
}
