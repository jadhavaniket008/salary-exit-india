"use client";

import { Button } from "@/components/ui";
import { ValidationSummary } from "@/components/calculators";
import { CompareTable, Disclosure, MoneyField, NumberField, SelectField, Stat, StatGrid } from "@/components/tools/fields";
import { formatInr } from "@/lib/format-inr";
import { EMPTY_UPS_FORM, parseUpsForm, type UpsFormValues } from "@/lib/financial/government/form";
import {
  NPS_EMPLOYEE_RATE,
  NPS_GOVERNMENT_RATE,
  UPS_EMPLOYEE_RATE,
  UPS_GOVERNMENT_RATE,
  UPS_POOL_RATE_ESTIMATE,
} from "@/lib/financial/government/rates";
import type { GovSalaryResult } from "@/lib/financial/government/salary";
import { computeUpsPayout, UPS_MINIMUM_PAYOUT } from "@/lib/financial/government/ups";
import { StatusTag } from "./StatusTag";

/** Official illustration in the UPS notification: ₹45,000 average basic, 25 years, DA 53%. */
const OFFICIAL_ILLUSTRATION: UpsFormValues = {
  ...EMPTY_UPS_FORM,
  averageBasicPay: "45000",
  years: "25",
  finalDaPercent: "53",
};

export function PensionPanel({ salary, values, onChange }: {
  salary: GovSalaryResult | null;
  values: UpsFormValues;
  onChange: (values: UpsFormValues) => void;
}) {
  const update = (patch: Partial<UpsFormValues>) => onChange({ ...values, ...patch });
  const parsed = parseUpsForm(values);
  const result = parsed.value ? computeUpsPayout(parsed.value) : null;
  const base = salary ? salary.basicPay + salary.da : null;
  const share = (rate: number) => (base === null ? `${rate * 100}%` : formatInr(Math.round(base * rate)));

  return (
    <section aria-labelledby="gov-pension-heading" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="gov-pension-heading" className="text-lg font-semibold text-foreground">NPS and UPS</h2>
        <StatusTag status="existing" />
      </div>

      <CompareTable
        caption="Monthly pension contributions under NPS and UPS"
        columns={["NPS", "UPS"]}
        rows={[
          { label: "Deducted from your pay", values: [share(NPS_EMPLOYEE_RATE), share(UPS_EMPLOYEE_RATE)] },
          { label: "Government, to your account", values: [share(NPS_GOVERNMENT_RATE), share(UPS_GOVERNMENT_RATE)] },
          { label: "Government, to UPS pool (estimated)", values: ["—", share(UPS_POOL_RATE_ESTIMATE)] },
          { label: "Assured monthly payout", values: ["No", "Yes, with conditions"] },
        ]}
      />
      <p className="text-sm text-foreground-secondary">
        {base === null ? "Choose your pay level in the Salary view to see rupee amounts. " : "Based on basic + DA from the Salary view. "}
        NPS retirement income depends on investment returns and the annuity you buy, so it is not estimated, and this page does
        not say which scheme is better for you.
      </p>

      <h3 className="text-base font-semibold text-foreground">UPS assured payout</h3>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" className="min-h-11" onClick={() => onChange(OFFICIAL_ILLUSTRATION)}>Load official illustration</Button>
        <Button variant="secondary" className="min-h-11" onClick={() => onChange(EMPTY_UPS_FORM)}>Reset</Button>
        {salary ? (
          <Button variant="secondary" className="min-h-11" onClick={() => update({ averageBasicPay: String(salary.basicPay) })}>
            Use current basic pay
          </Button>
        ) : null}
      </div>
      <ValidationSummary messages={Object.values(parsed.errors).filter((m): m is string => Boolean(m))} />
      <div className="grid gap-4 sm:grid-cols-2">
        <MoneyField
          id="ups-average"
          label="Average basic pay, last 12 months"
          value={values.averageBasicPay}
          onChange={(averageBasicPay) => update({ averageBasicPay })}
          error={parsed.errors.averageBasicPay}
          hint="Include non-practising allowance if you draw it. Use the figure you expect at retirement."
        />
        <NumberField id="ups-years" label="Qualifying service, years" value={values.years} onChange={(years) => update({ years })} error={parsed.errors.years} />
        <NumberField id="ups-months" label="Extra months (optional)" value={values.months} onChange={(months) => update({ months })} error={parsed.errors.months} />
        <SelectField
          id="ups-exit"
          label="How service ends"
          value={values.exit}
          onChange={(exit) => update({ exit })}
          options={[
            { value: "superannuation", label: "Superannuation" },
            { value: "voluntary", label: "Voluntary retirement" },
            { value: "resignation", label: "Resignation, removal or dismissal" },
          ]}
        />
      </div>
      <Disclosure title="Corpus shortfall and lump sum inputs">
        <NumberField
          id="ups-corpus"
          label="Corpus transferred as % of benchmark corpus"
          value={values.corpusPercent}
          onChange={(corpusPercent) => update({ corpusPercent })}
          error={parsed.errors.corpusPercent}
          hint="Keep 100 unless your statement shows a shortfall, for example from withdrawals, missed contributions or investment choices."
        />
        <MoneyField
          id="ups-final-basic"
          label="Basic pay on the retirement date (optional)"
          value={values.finalBasicPay}
          onChange={(finalBasicPay) => update({ finalBasicPay })}
          error={parsed.errors.finalBasicPay}
          hint="Blank uses the average basic pay."
        />
        <NumberField
          id="ups-final-da"
          label="DA rate on the retirement date (%)"
          value={values.finalDaPercent}
          onChange={(finalDaPercent) => update({ finalDaPercent })}
          error={parsed.errors.finalDaPercent}
          hint="Today’s rate is only an assumption for a future date."
        />
      </Disclosure>

      <div aria-live="polite" className="space-y-3">
        {result === null ? (
          <p className="rounded-xl border border-border bg-surface p-4 text-sm text-foreground-secondary">
            Enter average basic pay and years of service to see the assured payout.
          </p>
        ) : !result.eligible ? (
          <p className="rounded-xl border border-border bg-surface p-4 text-sm font-medium text-foreground">{result.reason}</p>
        ) : (
          <>
            <StatGrid>
              <Stat label="Assured payout per month" value={formatInr(result.monthlyPayout)} helper="Before Dearness Relief" tone="positive" />
              <Stat label="Family payout per month" value={formatInr(result.familyPayout)} helper="60%, to the legally wedded spouse" />
              <Stat label="Lump sum on retirement" value={formatInr(result.lumpSum)} helper={`${result.completedSixMonths} completed half-years`} />
              <Stat label="Corpus ratio applied" value={`${Math.round(result.corpusRatio * 10_000) / 100}%`} />
            </StatGrid>
            {result.minimumApplied ? (
              <p className="text-sm text-foreground-secondary">
                The formula gives {formatInr(result.formulaPayout)}, so the {formatInr(UPS_MINIMUM_PAYOUT)} minimum is applied
                before any corpus shortfall. The minimum assumes regular contributions and no withdrawals.
              </p>
            ) : null}
            {result.startsAtSuperannuationDate ? (
              <p className="text-sm text-foreground-secondary">
                After voluntary retirement the payout starts only from the date you would have superannuated.
              </p>
            ) : null}
          </>
        )}
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 text-sm text-foreground-secondary">
        <p className="font-medium text-foreground">Not modelled</p>
        <ul className="list-inside list-disc">
          <li>Dearness Relief, which is added once the payout starts.</li>
          <li>The value of your individual and benchmark corpus, and any excess returned to you.</li>
          <li>Retirement under FR 56(j), employees who retired before 1 April 2025, and disciplinary cases.</li>
          <li>Whether you are eligible to choose UPS, or still can. Once chosen, the option is final.</li>
          <li>Income tax on the payout or lump sum.</li>
        </ul>
      </div>
    </section>
  );
}
