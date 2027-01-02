"use client";

import { ShareResultPanel } from "@/components/sharing/ShareResultPanel";
import { Button, Card } from "@/components/ui";
import { ChoiceGroup, CompareTable, Disclosure, MoneyField, NumberField, SelectField, Stat, StatGrid } from "@/components/tools/fields";
import { Note, Placeholder, useResultEvent, useToolForm, FormButtons } from "@/components/regulatory/parts";
import { trackEvent } from "@/lib/analytics/events";
import {
  BUDGET_EXAMPLE,
  budgetBandTable,
  buildHypotheticalRuleSet,
  compareBudget,
  enactedHypothesis,
  type BudgetProfile,
  type Hypothesis,
} from "@/lib/financial/regulatory/budget";
import { formReader, type FormValues } from "@/lib/financial/regulatory/form";
import { formatPercent, formatSignedInr } from "@/lib/financial/money";
import { DEFAULT_BASIC_SHARE_OF_CTC } from "@/lib/financial/salary/package";
import { formatInr } from "@/lib/format-inr";
import { ROUTES } from "@/lib/routes";
import type { TaxRegime } from "@/types/salary";

const TOOL = "budget-salary";

/** Form values for a hypothesis; limits and rates are indexed by band. */
function hypothesisValues(h: Hypothesis): FormValues {
  const values: FormValues = {
    standardDeduction: String(h.standardDeduction),
    rebateLimit: String(h.rebateLimit),
  };
  h.limits.forEach((limit, i) => (values[`limit${i}`] = String(limit)));
  h.ratesPercent.forEach((rate, i) => (values[`rate${i}`] = String(rate)));
  return values;
}

const base = (regime: TaxRegime): FormValues => ({
  gross: "", basic: "", regime, pfMode: "statutory-ceiling", professionalTax: "", otherDeductions: "",
  ...hypothesisValues(enactedHypothesis(regime)),
});

const EMPTY = base("new");
const EXAMPLE_VALUES: FormValues = {
  ...EMPTY,
  gross: String(BUDGET_EXAMPLE.grossAnnual),
  ...hypothesisValues(BUDGET_EXAMPLE.hypothesis),
};

function toInputs(values: FormValues) {
  const { num, errors } = formReader(values);
  const regime: TaxRegime = values.regime === "old" ? "old" : "new";
  const enacted = enactedHypothesis(regime);
  const gross = num("gross", { label: "Annual salary" });
  const basic = num("basic", { label: "Annual Basic + DA", fallback: gross * DEFAULT_BASIC_SHARE_OF_CTC });
  if (!errors.basic && !errors.gross && basic > gross) errors.basic = "Basic + DA cannot be more than the salary.";
  const profile: BudgetProfile = {
    regime,
    pfMode: values.pfMode === "full-basic" || values.pfMode === "none" ? values.pfMode : "statutory-ceiling",
    professionalTaxAnnual: num("professionalTax", { label: "Professional tax a year", fallback: 0, max: 2_500 }),
    otherOldRegimeDeductions: num("otherDeductions", { label: "Other old-regime deductions", fallback: 0 }),
  };
  const hypothesis: Hypothesis = {
    limits: enacted.limits.map((_, i) => num(`limit${i}`, { label: `Band ${i + 1} end` })),
    ratesPercent: enacted.ratesPercent.map((_, i) => num(`rate${i}`, { label: `Band ${i + 1} rate`, max: 100 })),
    standardDeduction: num("standardDeduction", { label: "Standard deduction" }),
    rebateLimit: num("rebateLimit", { label: "Rebate income limit" }),
  };
  const changed = JSON.stringify(hypothesis) !== JSON.stringify(enacted);
  return { gross, basic, profile, hypothesis, changed, errors };
}

export function BudgetSalaryClient() {
  const { values, set, loadExample, reset, shown, touched, isExample } = useToolForm(TOOL, EMPTY, EXAMPLE_VALUES);
  const { gross, basic, profile, hypothesis, changed, errors } = toInputs(values);
  const enacted = enactedHypothesis(profile.regime);
  const built = buildHypotheticalRuleSet(profile.regime, hypothesis);
  const hypothesisFieldError = Object.keys(errors).some((k) => /^(limit|rate\d|standardDeduction|rebateLimit)/.test(k));
  const hypothesisError = !hypothesisFieldError && !built.ok ? built.error : null;
  const ready = Object.keys(errors).length === 0 && gross > 0 && built.ok;
  const result = ready && built.ok ? compareBudget(gross, basic, profile, built.ruleSet) : null;
  const table = built.ok && !hypothesisFieldError ? budgetBandTable(profile, built.ruleSet) : null;
  useResultEvent(TOOL, ready && touched);
  useResultEvent(TOOL, ready && touched && changed, "scenario_compared");

  const changeRegime = (next: TaxRegime) => {
    set("regime")(next);
    Object.entries(hypothesisValues(enactedHypothesis(next))).forEach(([k, v]) => set(k)(v));
  };
  const useEnacted = () => Object.entries(hypothesisValues(enacted)).forEach(([k, v]) => set(k)(v));

  const percent = result?.takeHomeChangePercent ?? null;
  const card = result && changed && percent !== null
    ? {
        kicker: "Budget 2027 what-if",
        headline: "If my own hypothetical slabs applied",
        primaryValue: `${percent > 0 ? "+" : ""}${formatPercent(percent)}`,
        primaryLabel: "change in estimated monthly take-home",
        supporting: ["My hypothesis, not a Budget announcement", "Compared with Tax Year 2026–27 rules"],
        badge: "Illustrative" as const,
        cta: "Test your own slabs",
      }
    : null;

  return (
    <div className="space-y-5">
      <dl className="grid gap-2 sm:grid-cols-3">
        {[
          ["Enacted", "Tax Year 2026–27 rules"],
          ["Proposed", "None. Budget 2027 has not been presented; no date is official."],
          ["Your what-if", changed ? "Your own hypothesis, not an announcement" : "Same as enacted until you change it"],
        ].map(([term, text]) => (
          <div key={term} className="rounded-xl border border-border bg-surface p-3">
            <dt className="text-xs font-semibold text-foreground-secondary">{term}</dt>
            <dd className="mt-1 text-sm text-foreground">{text}</dd>
          </div>
        ))}
      </dl>

      <Card className="space-y-4 p-4 sm:p-6">
        <MoneyField id="bg-gross" label="Annual salary before tax (₹)" value={values.gross} onChange={set("gross")} error={shown(errors, "gross")} hint="Fixed gross, not CTC" />
        <ChoiceGroup
          name="bg-regime"
          legend="Regime to test"
          value={profile.regime}
          onChange={changeRegime}
          options={[
            { value: "new", label: "New" },
            { value: "old", label: "Old" },
          ]}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <MoneyField id="bg-std" label="Hypothetical standard deduction (₹)" value={values.standardDeduction} onChange={set("standardDeduction")} error={errors.standardDeduction} hint={`Enacted: ${formatInr(enacted.standardDeduction)}`} />
          <MoneyField id="bg-rebate" label="Hypothetical rebate income limit (₹)" value={values.rebateLimit} onChange={set("rebateLimit")} error={errors.rebateLimit} hint={`Enacted: ${formatInr(enacted.rebateLimit)}`} />
        </div>

        <Disclosure title="Your hypothetical slabs" onOpen={() => trackEvent("advanced_mode_open", { tool: TOOL }, { once: true })}>
          {enacted.ratesPercent.map((enactedRate, i) => (
            <div key={i} className="grid grid-cols-2 gap-3">
              {i < enacted.limits.length ? (
                <MoneyField id={`bg-limit${i}`} label={`Band ${i + 1} ends at (₹)`} value={values[`limit${i}`] ?? ""} onChange={set(`limit${i}`)} error={errors[`limit${i}`]} />
              ) : (
                <p className="self-center text-sm text-foreground-secondary">Band {i + 1}: everything above</p>
              )}
              <NumberField id={`bg-rate${i}`} label={`Band ${i + 1} rate (%)`} value={values[`rate${i}`] ?? ""} onChange={set(`rate${i}`)} error={errors[`rate${i}`]} hint={`Enacted: ${enactedRate}%`} />
            </div>
          ))}
          <Button variant="secondary" className="min-h-11" onClick={useEnacted}>Restore enacted values</Button>
        </Disclosure>

        <Disclosure title="PF, professional tax and deductions">
          <MoneyField id="bg-basic" label="Annual Basic + DA (₹)" value={values.basic} onChange={set("basic")} error={shown(errors, "basic")} hint="Blank = 40% of salary (assumption)" />
          <SelectField
            id="bg-pf"
            label="Employee PF"
            value={profile.pfMode}
            onChange={set("pfMode")}
            options={[
              { value: "statutory-ceiling", label: "12% up to the ₹25,000 ceiling" },
              { value: "full-basic", label: "12% of full Basic + DA" },
              { value: "none", label: "No PF" },
            ]}
          />
          <MoneyField id="bg-pt" label="Professional tax a year (₹)" value={values.professionalTax} onChange={set("professionalTax")} error={shown(errors, "professionalTax")} hint="Depends on your state; blank = 0" />
          {profile.regime === "old" ? (
            <MoneyField id="bg-other" label="Other old-regime deductions a year (₹)" value={values.otherDeductions} onChange={set("otherDeductions")} error={shown(errors, "otherDeductions")} hint="Held the same on both sides" />
          ) : null}
        </Disclosure>

        {hypothesisError ? <p role="alert" className="text-sm text-negative">{hypothesisError}</p> : null}
        <FormButtons onExample={loadExample} onReset={reset} isExample={isExample} />
        <p className="text-xs text-foreground-muted">The example uses an illustrative what-if. It is not a proposal or a forecast.</p>
      </Card>

      <section aria-live="polite" aria-label="Results" className="space-y-4">
        {!result ? (
          <Placeholder>Enter your annual salary to compare monthly take-home.</Placeholder>
        ) : (
          <>
            <StatGrid>
              <Stat label="Take-home a month, enacted rules" value={formatInr(result.current.monthlyTakeHome)} />
              <Stat
                label="Take-home a month, your what-if"
                value={formatInr(result.revised.monthlyTakeHome)}
                helper={`${formatSignedInr(result.monthlyChange)} (${formatPercent(result.takeHomeChangePercent)})`}
                tone={result.monthlyChange > 0.5 ? "positive" : result.monthlyChange < -0.5 ? "negative" : "neutral"}
              />
              <Stat label="Tax a year, enacted rules" value={formatInr(result.current.total)} />
              <Stat label="Tax a year, your what-if" value={formatInr(result.revised.total)} />
            </StatGrid>
            {card && percent !== null ? (
              <ShareResultPanel
                tool={TOOL}
                path={ROUTES.budgetSalaryCalculator}
                card={card}
                cardWithAmounts={{
                  ...card,
                  primaryValue: formatSignedInr(result.monthlyChange),
                  primaryLabel: "a month under my hypothesis",
                }}
              />
            ) : null}
          </>
        )}
      </section>

      {table ? (
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">Across salary levels</h2>
          <CompareTable
            caption="Annual tax and monthly take-home change at round salary levels"
            columns={["Tax now", "Tax in your what-if", "Change a month"]}
            rows={table.map((row) => ({
              label: formatInr(row.gross),
              values: [formatInr(row.current.total), formatInr(row.revised.total), formatSignedInr(row.monthlyChange)],
            }))}
          />
          <p className="text-xs text-foreground-muted">
            Round figures, not typical salaries. Basic + DA is taken as 40% of each; your PF, professional tax and deduction choices are applied.
          </p>
        </div>
      ) : null}

      <Note>
        <p>Surcharge and the 4% cess stay at current rules in your what-if. It compares rules only and says nothing about which tax year a real change would apply to.</p>
      </Note>
    </div>
  );
}
