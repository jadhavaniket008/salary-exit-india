"use client";

import type { FormEvent, ReactNode } from "react";
import { trackCalculatorStarted } from "@/lib/analytics/client";
import type { CalculatorSlug } from "@/lib/routes";

/** Counts "started" the first time a figure is typed into the calculator. No value is read. */
export function CalculatorInteraction({ slug, children }: { slug: CalculatorSlug; children: ReactNode }) {
  const onChange = (event: FormEvent<HTMLDivElement>) => {
    const field = event.target as HTMLInputElement;
    if (field.type === "checkbox" || field.type === "radio") return;
    trackCalculatorStarted(slug);
  };
  return (
    <div className="space-y-8" onChangeCapture={onChange}>
      {children}
    </div>
  );
}
