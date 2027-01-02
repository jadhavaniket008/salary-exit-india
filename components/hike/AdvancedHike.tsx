"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Card } from "@/components/ui";
import { ValidationSummary } from "@/components/calculators";
import {
  ChoiceGroup,
  CompareTable,
  Disclosure,
  MoneyField,
  NumberField,
  SelectField,
  Stat,
  StatGrid,
} from "@/components/tools/fields";
import { analyseHike, currentTaxYearImpact, requiredHike } from "@/lib/financial/hike/analysis";
import type { HikeFormValues } from "@/lib/financial/hike/scenarios";
import { formatPercent, formatSignedInr } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";
import { trackCalculatorStarted, trackCalculatorUse } from "@/lib/analytics/client";
import { trackEvent } from "@/lib/analytics/events";
import { HikeResults } from "./HikeResults";
import { DEFAULT_CHOICES, EMPTY_FORM, readForm, type HikeForm, type HikeFormKey } from "./form";

export type AdvancedMode = "inhand" | "required" | "compare";

const EXAMPLE: Partial<HikeForm> = {
  currentAmount: "1500000",
  revisedAmount: "1800000",
  currentVariable: "100000",
  revisedVariable: "200000",
  payout: "80",
  rentChange: "5000",
  inflation: "5",
  switchAmount: "2100000",
  switchVariable: "300000",
  switchRentChange: "10000",
  switchJoiningBonus: "100000",
  switchRelocationCost: "60000",
  extraSavings: "15000",
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function AdvancedHike({ mode, initial, scenarioId, onReset }: {
  mode: AdvancedMode;
  initial?: Partial<HikeFormValues>;
  scenarioId?: string;
  onReset?: () => void;
}) {
  const [form, setForm] = useState<HikeForm>({ ...EMPTY_FORM, ...initial });
  const [choices, setChoices] = useState(DEFAULT_CHOICES);
  const [edited, setEdited] = useState(false);
  // Prefilled figures are fictional until the visitor changes one of them.
  const [example, setExample] = useState(Boolean(initial));
  const completed = useRef(false);

  const set = (key: HikeFormKey) => (value: string) => {
    if (!edited) trackCalculatorStarted("salaryHike");
    setEdited(true);
    setExample(false);
    setForm((f) => ({ ...f, [key]: value }));
  };

  const parsed = readForm(form, choices);
  const errorList = Object.values(parsed.errors);
  const valid = errorList.length === 0;
  const hasCurrent = valid && parsed.current.annualAmount > 0;
  const hasBoth = hasCurrent && parsed.revised.annualAmount > 0;
  const shared = { current: parsed.current, assumptions: parsed.assumptions };

  const analysis = hasBoth ? analyseHike({ ...shared, revised: parsed.revised, extras: parsed.extras }) : null;
  const taxYear = hasBoth ? currentTaxYearImpact(parsed.current, parsed.revised, parsed.assumptions, parsed.effectiveMonth) : null;
  const required =
    mode === "required" && hasCurrent
      ? requiredHike({ ...shared, extraMonthlySavings: parsed.extraSavings, extraMonthlyExpenses: parsed.extraExpenses })
      : null;
  const switchAnalysis =
    mode === "compare" && hasBoth && parsed.switchOffer.annualAmount > 0
      ? analyseHike({ ...shared, revised: parsed.switchOffer, extras: parsed.switchExtras })
      : null;

  const complete = mode === "required" ? required !== null : mode === "compare" ? switchAnalysis !== null : analysis !== null;
  useEffect(() => {
    if (edited && complete && !completed.current) {
      completed.current = true;
      trackCalculatorUse("salaryHike");
      if (mode === "compare") trackEvent("scenario_compared", { tool: "salary-hike", mode }, { once: true });
    }
  }, [edited, complete, mode]);

  const loadExample = () => {
    setForm({ ...EMPTY_FORM, ...EXAMPLE });
    setExample(true);
    setChoices(DEFAULT_CHOICES);
    trackEvent("scenario_loaded", { tool: "salary-hike", scenario_id: "example" });
  };
  const reset = () => {
    setForm(EMPTY_FORM);
    setChoices(DEFAULT_CHOICES);
    setEdited(false);
    setExample(false);
    onReset?.();
  };

  const basisLabel = choices.basis === "ctc" ? "CTC" : "gross salary";
  const money = (key: HikeFormKey, label: string, hint?: string, placeholder?: string) => (
    <MoneyField id={`hike-${key}`} label={label} value={form[key]} onChange={set(key)} error={parsed.errors[key]} hint={hint} placeholder={placeholder} />
  );

  return (
    <div className="space-y-6">
      <Card className="space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="min-h-11" onClick={loadExample}>Load example</Button>
          <Button variant="ghost" className="min-h-11" onClick={reset}>Reset</Button>
        </div>
        {example ? (
          <p role="status" className="text-sm font-medium text-foreground-secondary">
            Illustrative example figures. Replace them with your own.
          </p>
        ) : null}
        <ChoiceGroup
          name="hike-basis"
          legend="The annual amounts are"
          value={choices.basis}
          onChange={(basis) => setChoices((c) => ({ ...c, basis }))}
          options={[{ value: "ctc", label: "CTC" }, { value: "gross", label: "Gross salary" }]}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {money("currentAmount", `Current annual ${basisLabel} (₹)`, "Include target variable pay")}
          {money("currentVariable", "Current target variable (₹ a year)", "0 if none")}
          {mode !== "required" ? (
            <>
              {money("revisedAmount", mode === "compare" ? `Appraisal ${basisLabel} (₹)` : `Revised annual ${basisLabel} (₹)`)}
              {money("revisedVariable", mode === "compare" ? "Appraisal target variable (₹)" : "Revised target variable (₹ a year)")}
            </>
          ) : (
            <>
              {money("extraSavings", "Extra savings you want each month (₹)")}
              <MoneyField id="hike-extraExpenses" label="Added monthly expenses (₹)" value={form.extraExpenses} onChange={set("extraExpenses")} error={parsed.errors.extraExpenses} hint="Rent or travel increase; negative if costs fall" />
            </>
          )}
        </div>
        {mode === "compare" ? (
          <fieldset className="space-y-4 rounded-xl border border-border p-4">
            <legend className="px-1 text-sm font-semibold text-foreground">Job switch offer</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {money("switchAmount", `Switch offer annual ${basisLabel} (₹)`)}
              {money("switchVariable", "Switch target variable (₹)")}
              {money("switchRentChange", "Rent difference a month (₹)", "Versus today")}
              {money("switchTravelChange", "Travel difference a month (₹)")}
              {money("switchJoiningBonus", "Joining bonus (₹)", "Check clawback terms")}
              {money("switchRelocationCost", "Relocation cost (₹)")}
              {money("switchNoticeBuyout", "Notice buyout you pay (₹)")}
            </div>
          </fieldset>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <ChoiceGroup
            name="hike-regime"
            legend="Tax regime (Tax Year 2026–27)"
            value={choices.regime}
            onChange={(regime) => setChoices((c) => ({ ...c, regime }))}
            options={[{ value: "new", label: "New" }, { value: "old", label: "Old" }]}
          />
          <NumberField id="hike-payout" label="Expected variable payout (%)" value={form.payout} onChange={set("payout")} error={parsed.errors.payout} hint="We also show 0% and 100%" />
        </div>

        <Disclosure title="Expenses, bonuses, PF and other assumptions" onOpen={() => trackEvent("advanced_mode_open", { tool: "salary-hike" }, { once: true })}>
          <div className="grid gap-4 sm:grid-cols-2">
            {money("currentFixed", "Current fixed cash salary (₹)", "Excluding employer PF and gratuity; blank = estimated")}
            {mode !== "required" ? money("revisedFixed", "Revised fixed cash salary (₹)", "Blank = estimated") : null}
            {money("currentBasic", "Current Basic + DA (₹ a year)", "Blank = 40% assumption")}
            {mode !== "required" ? money("revisedBasic", "Revised Basic + DA (₹ a year)", "Blank = 40% assumption") : null}
            {money("currentTakeHome", "Actual current monthly take-home (₹)", "Optional override from your payslip")}
            {mode === "inhand" ? money("revisedTakeHome", "Revised monthly take-home override (₹)", "Optional") : null}
            {money("professionalTax", "Professional tax (₹ a year)", "State-specific; 0 if none")}
            {choices.regime === "old" ? money("oldDeductions", "Other old-regime deductions (₹)", "HRA exemption, 80D etc.; PF is added automatically") : null}
            {mode !== "required" ? (
              <>
                {money("currentWorkExpenses", "Current monthly work expenses (₹)")}
                {money("revisedWorkExpenses", "Revised monthly work expenses (₹)")}
                {money("rentChange", "Rent difference a month (₹)", "Negative if rent falls")}
                {money("travelChange", "Travel difference a month (₹)")}
                {money("otherChange", "Other recurring difference a month (₹)")}
                <NumberField id="hike-inflation" label="Inflation assumption (% a year)" value={form.inflation} onChange={set("inflation")} error={parsed.errors.inflation} hint="Your assumption, not a forecast" />
                {money("joiningBonus", "Joining bonus (₹)")}
                {money("retentionBonus", "Retention bonus (₹)", "Often conditional")}
                {money("relocationCost", "Relocation expenses (₹)")}
                {money("noticeBuyout", "Notice buyout you pay (₹)")}
              </>
            ) : null}
            <SelectField
              id="hike-pfMode"
              label="Employee PF basis"
              value={choices.pfMode}
              onChange={(pfMode) => setChoices((c) => ({ ...c, pfMode }))}
              options={[
                { value: "statutory-ceiling", label: "12% up to ₹25,000 wage ceiling" },
                { value: "full-basic", label: "12% of full Basic + DA" },
                { value: "none", label: "No PF" },
              ]}
            />
            {mode === "inhand" ? (
              <SelectField
                id="hike-effectiveMonth"
                label="First month of revised salary"
                value={form.effectiveMonth}
                onChange={set("effectiveMonth")}
                options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
              />
            ) : null}
          </div>
        </Disclosure>
        <ValidationSummary messages={errorList} />
      </Card>

      {mode === "required" ? (
        required ? (
          <div className="rounded-xl border border-border bg-surface p-5" role="status" aria-live="polite">
            <p className="text-sm text-foreground-secondary">Ask for at least (annual {basisLabel})</p>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-positive">
              {required.requiredAmount === null ? "Out of range" : formatInr(required.requiredAmount)}
            </p>
            <p className="mt-1 text-sm text-foreground">
              A hike of {formatPercent(required.requiredHikePercent)} to reach about {formatInr(required.targetMonthlyTakeHome)} monthly take-home from fixed pay.
            </p>
            <p className="mt-2 text-xs text-foreground-muted">
              Assumes your variable share stays the same and variable pays nothing towards the monthly target.
            </p>
          </div>
        ) : (
          <Placeholder text="Enter your current pay and the extra savings you want." />
        )
      ) : mode === "compare" ? (
        analysis && switchAnalysis ? (
          <div className="space-y-4" role="status" aria-live="polite">
            <CompareTable
              caption="Appraisal compared with job switch"
              columns={["Appraisal", "Switch"]}
              rows={[
                { label: "Monthly take-home change", values: [formatSignedInr(analysis.monthlyTakeHomeChange), formatSignedInr(switchAnalysis.monthlyTakeHomeChange)] },
                { label: "Monthly surplus change", values: [formatSignedInr(analysis.monthlySurplusChange), formatSignedInr(switchAnalysis.monthlySurplusChange)] },
                { label: "Recurring annual benefit", values: [formatSignedInr(analysis.recurringAnnualBenefit), formatSignedInr(switchAnalysis.recurringAnnualBenefit)] },
                { label: "First-year benefit", values: [formatSignedInr(analysis.firstYearBenefit), formatSignedInr(switchAnalysis.firstYearBenefit)] },
                { label: "Benefit at 0% variable", values: [formatSignedInr(analysis.scenarios[0].recurringAnnualBenefit), formatSignedInr(switchAnalysis.scenarios[0].recurringAnnualBenefit)] },
              ]}
            />
            <StatGrid>
              <Stat
                label="Higher recurring benefit"
                value={switchAnalysis.recurringAnnualBenefit === analysis.recurringAnnualBenefit ? "Same" : switchAnalysis.recurringAnnualBenefit > analysis.recurringAnnualBenefit ? "Job switch" : "Appraisal"}
                helper={`Difference ${formatInr(Math.abs(switchAnalysis.recurringAnnualBenefit - analysis.recurringAnnualBenefit))} a year`}
              />
              <Stat
                label="Higher first-year benefit"
                value={switchAnalysis.firstYearBenefit === analysis.firstYearBenefit ? "Same" : switchAnalysis.firstYearBenefit > analysis.firstYearBenefit ? "Job switch" : "Appraisal"}
                helper="Job security, growth and fit are not measured here"
              />
            </StatGrid>
          </div>
        ) : (
          <Placeholder text="Enter current pay, the appraisal offer and the job switch offer." />
        )
      ) : analysis ? (
        <>
          {taxYear && taxYear.monthsOnRevised < 12 ? (
            <p className="rounded-xl border border-border bg-surface-subtle p-4 text-sm text-foreground-secondary">
              In Tax Year 2026–27 (April to March), {taxYear.monthsOnRevised} month(s) on the new salary add about{" "}
              <strong className="text-foreground">{formatSignedInr(taxYear.extraFixedTakeHome)}</strong> of fixed take-home,
              with tax computed on the blended annual salary. Payroll may spread the TDS differently.
            </p>
          ) : null}
          <HikeResults result={analysis} assumptions={parsed.assumptions} scenarioId={example ? scenarioId : undefined} illustrative={example} />
        </>
      ) : (
        <Placeholder text="Enter current and revised pay to see your real hike." />
      )}
    </div>
  );
}

function Placeholder({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-surface-subtle p-6 text-sm text-foreground-secondary">{text}</div>
  );
}
