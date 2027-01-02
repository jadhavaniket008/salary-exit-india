"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { ChoiceGroup, MoneyField, NumberField } from "@/components/tools/fields";
import { computeGratuity } from "@/lib/calculators/gratuity";
import { computeLeaveEncashment } from "@/lib/calculators/leave-encashment";
import { computeNoticeBuyout } from "@/lib/calculators/notice-buyout";
import { DEFAULT_GRATUITY_ASSUMPTIONS } from "@/lib/config/gratuity";
import { parseAmount } from "@/lib/financial/money";
import { parseMonthKey, monthLabel } from "@/lib/financial/resignation/months";
import type { ResignationField } from "@/lib/financial/resignation/form";
import { inr } from "./display";

type Props = {
  startMonth: string | null;
  onApply: (field: ResignationField, value: string) => void;
};

function read(raw: string, label: string, max?: number) {
  const parsed = parseAmount(raw, { label, fallback: 0, max });
  return parsed.ok ? { value: parsed.value, error: undefined } : { value: 0, error: parsed.error };
}

function Estimate({ amount, target, onUse }: { amount: number; target: string; onUse: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-foreground">
        Gross pre-tax estimate: <span className="font-mono font-semibold tabular-nums">{inr(amount)}</span>
      </p>
      <Button variant="secondary" className="min-h-11" disabled={amount <= 0} onClick={onUse}>
        Use as {target}
      </Button>
    </div>
  );
}

/** Optional helpers that reuse the site’s existing calculators to fill one field each. */
export function ExitEstimators({ startMonth, onApply }: Props) {
  const [basic, setBasic] = useState("");
  const [leaveDays, setLeaveDays] = useState("");
  const [dayBasis, setDayBasis] = useState<"26" | "30">("26");
  const [years, setYears] = useState("");
  const [gross, setGross] = useState("");
  const [noticeDays, setNoticeDays] = useState("");

  const monthly = read(basic, "Basic plus DA");
  const days = read(leaveDays, "Leave days", 1000);
  const service = read(years, "Completed years", 60);
  const grossPay = read(gross, "Gross monthly salary");
  const owed = read(noticeDays, "Notice days", 365);

  const leave = computeLeaveEncashment({
    basicAndDaMonthly: monthly.value,
    unusedLeaveDays: days.value,
    dayBasis: dayBasis === "30" ? 30 : 26,
  }).encashmentAmount;

  const minimumYears = DEFAULT_GRATUITY_ASSUMPTIONS.minimumYearsForEligibility;
  const eligible = service.value >= minimumYears;
  const gratuity = eligible
    ? computeGratuity({
        lastDrawnMonthlySalary: monthly.value,
        yearsOfService: service.value,
        // Only affects the tax split, which this gross estimate does not use.
        coveredUnderGratuityAct: true,
      }).gratuityAmount
    : 0;

  const start = startMonth ? parseMonthKey(startMonth) : null;
  const buyout = start
    ? computeNoticeBuyout({
        grossMonthlySalary: grossPay.value,
        noticeDays: owed.value,
        month: start.month,
        year: start.year,
      }).buyoutAmount
    : 0;

  const use = (field: ResignationField, amount: number) => onApply(field, String(Math.round(amount)));

  return (
    <div className="space-y-6">
      <p className="text-xs text-foreground-secondary">
        Optional. These are gross pre-tax estimates using common formulas. Your employer’s policy and tax can lower what
        you receive, so edit the figure after using it. Entries here are not stored.
      </p>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-foreground">Leave encashment and gratuity</h3>
        <MoneyField id="resignation-est-basic" label="Monthly basic + DA" value={basic} onChange={setBasic} error={monthly.error} />
        <NumberField id="resignation-est-leave-days" label="Encashable leave days" value={leaveDays} onChange={setLeaveDays} error={days.error} />
        <ChoiceGroup<"26" | "30">
          name="resignation-est-day-basis"
          legend="Days per month used by your employer"
          value={dayBasis}
          onChange={setDayBasis}
          options={[{ value: "26", label: "26 days" }, { value: "30", label: "30 days" }]}
        />
        <Estimate amount={leave} target="leave encashment" onUse={() => use("leaveEncashment", leave)} />

        <NumberField
          id="resignation-est-years"
          label="Completed years of service"
          value={years}
          onChange={setYears}
          error={service.error}
          hint="Uses the basic + DA above and the 15/26 formula, without any statutory or employer ceiling"
        />
        {years.trim() !== "" && !eligible ? (
          <p className="text-xs text-warning">
            No gratuity is estimated below {minimumYears} years. Some cases, such as fixed-term contracts or a more
            generous employer policy, differ; enter that amount yourself.
          </p>
        ) : null}
        <Estimate amount={gratuity} target="gratuity" onUse={() => use("gratuity", gratuity)} />
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-foreground">Notice period buyout</h3>
        <MoneyField id="resignation-est-gross" label="Gross monthly salary" value={gross} onChange={setGross} error={grossPay.error} />
        <NumberField
          id="resignation-est-notice-days"
          label="Notice days you will not serve"
          value={noticeDays}
          onChange={setNoticeDays}
          error={owed.error}
          hint={`Calendar days of ${monthLabel(startMonth, 1)}; contracts may use another divisor`}
        />
        <Estimate amount={buyout} target="notice buyout" onUse={() => use("noticeBuyout", buyout)} />
      </div>
    </div>
  );
}
