"use client";

import { useState } from "react";
import { ChoiceGroup, CompareTable, Stat, StatGrid } from "@/components/tools/fields";
import { compareEpfCeiling, type EpfMembership } from "@/lib/financial/regulatory/epf-change";
import { formatSignedInr } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";

/** Old vs new wage ceiling for the wage just estimated. */
export function EpfCeilingChange({ wage, applyCeiling }: { wage: number; applyCeiling: boolean }) {
  const [membership, setMembership] = useState<EpfMembership>("existing");
  const c = compareEpfCeiling({ pfWageMonthly: wage, applyCeiling, membership });
  const rupees = (value: number) => formatInr(value, { decimals: true });
  const row = (label: string, old: number, actual: number, current: number) => ({
    label,
    values: [rupees(old), rupees(actual), rupees(current)],
  });

  return (
    <section aria-labelledby="epf-change-heading" className="space-y-4">
      <h2 id="epf-change-heading" className="text-lg font-semibold text-foreground">
        Effect of the ceiling change (₹15,000 to ₹25,000)
      </h2>
      <ChoiceGroup
        name="epf-membership"
        legend="Were you a PF member before 17 September 2026?"
        value={membership}
        onChange={setMembership}
        options={[
          { value: "existing", label: "Yes, already a member" },
          { value: "new-from-2026-09-17", label: "No, covered from 17 September" },
        ]}
      />
      <div aria-live="polite" className="space-y-4">
        <StatGrid>
          <Stat label="Your PF, Tax Year 2026–27" value={rupees(c.transition.taxYear)} helper="April 2026 to March 2027" />
          <Stat label="Change from the old ceiling" value={formatSignedInr(c.taxYearIncrease)} helper={`${formatSignedInr(c.monthlyIncrease)} a month from October`} />
        </StatGrid>
        <CompareTable
          caption="Employee PF under the old ceiling, the actual 2026–27 transition and the new ceiling"
          columns={["₹15,000 all year", "Actual 2026–27", "₹25,000 all year"]}
          rows={[
            row("April to August, a month", c.historical.monthly, c.transition.aprilToAugustMonthly, c.current.monthly),
            row("September", c.historical.monthly, c.transition.september, c.current.monthly),
            row("October to March, a month", c.historical.monthly, c.transition.octoberToMarchMonthly, c.current.monthly),
            row("Year: your PF", c.historical.taxYear, c.transition.taxYear, c.current.taxYear),
            row("Year: with employer’s equal share", c.historical.taxYear * 2, c.transition.taxYear * 2, c.current.taxYear * 2),
          ]}
        />
      </div>
      <p className="text-xs text-foreground-muted">
        Assumes the same PF wage all year. September is 16/30 at the old ceiling and 14/30 at the new one. The employer’s 12% includes pension (EPS) and, where CTC includes it, may also reduce cash pay. Payroll rounding and arrears can differ.
        {applyCeiling ? "" : " You chose PF on full wages, so the ceiling does not change the figure."}
      </p>
    </section>
  );
}
