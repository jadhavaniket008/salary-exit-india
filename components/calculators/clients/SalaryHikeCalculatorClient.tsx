"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button, Card, FormField, Input } from "@/components/ui";
import { TwoValueCompareBar } from "@/components/charts/TwoValueCompareBar";
import { ResultReveal } from "@/components/motion/ResultReveal";
import {
  AssumptionsBlock,
  CalculatorPageLayout,
  CollapsibleBreakdown,
  FaqSection,
  FormActions,
  PrimaryMetric,
  RequiredInputsCallout,
  ValidationSummary,
  WorkedExample,
} from "@/components/calculators";
import { ChoiceGroup, MoneyField, NumberField, Stat, StatGrid } from "@/components/tools/fields";
import { AdvancedHike, type AdvancedMode } from "@/components/hike/AdvancedHike";
import { ShareResultPanel } from "@/components/sharing/ShareResultPanel";
import { OfferReviewCta } from "@/components/monetization/OfferReviewCta";
import { useQueryParam } from "@/hooks/useQueryParam";
import { trackCalculatorUse } from "@/lib/analytics/client";
import { trackEvent } from "@/lib/analytics/events";
import { computeSalaryHike, SALARY_HIKE_WORKED_EXAMPLE_INPUT } from "@/lib/calculators/salary-hike";
import { revisedFromPercent } from "@/lib/financial/hike/analysis";
import { getHikeScenario, HIKE_SCENARIOS } from "@/lib/financial/hike/scenarios";
import { formatPercent, parseAmount } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";
import { ROUTES } from "@/lib/routes";
import { sanitizeNumber } from "@/lib/validation/sanitize";
import { assertNonNegative } from "@/lib/validation/validators";
import { focusFirstInvalidField } from "@/lib/validation/focus-first-invalid";
import type { SalaryHikeOutput } from "@/types/hike";

type Mode = "percent" | "from-percent" | AdvancedMode;

const MODES: { value: Mode; label: string }[] = [
  { value: "percent", label: "Hike %" },
  { value: "from-percent", label: "Salary after %" },
  { value: "inhand", label: "Real in-hand hike" },
  { value: "required", label: "How much to ask" },
  { value: "compare", label: "Appraisal vs switch" },
];

function QuickPercent({ onExplore }: { onExplore: () => void }) {
  const [oldC, setOldC] = useState("");
  const [newC, setNewC] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<SalaryHikeOutput | null>(null);
  const oldParsed = useMemo(() => sanitizeNumber(oldC), [oldC]);
  const newParsed = useMemo(() => sanitizeNumber(newC), [newC]);

  function reset() {
    setOldC("");
    setNewC("");
    setErrors([]);
    setFieldErrors({});
    setResult(null);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextFieldErrors: Record<string, string> = {};
    const check = (raw: string, label: string, key: string) => {
      const parsed = sanitizeNumber(raw, { label });
      const error = parsed.ok ? assertNonNegative(label, parsed.value) : parsed.error;
      if (error) nextFieldErrors[key] = error;
      return parsed.ok ? parsed.value : 0;
    };
    const o = check(oldC, "Old annual CTC", "old");
    const n = check(newC, "New annual CTC", "new");

    setErrors(Object.values(nextFieldErrors));
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) {
      setResult(null);
      focusFirstInvalidField(["old", "new"], nextFieldErrors);
      return;
    }
    setResult(computeSalaryHike({ oldAnnualCtc: o, newAnnualCtc: n }));
    trackCalculatorUse("salaryHike");
  }

  return (
    <div className="space-y-4">
      <RequiredInputsCallout items={["Old annual amount (₹)", "New annual amount (₹)"]} />
      <Card className="space-y-6 p-4 sm:p-6">
        <form className="space-y-5" onSubmit={onSubmit} noValidate>
          <FormField label="Old annual CTC / gross (₹)" id="old" error={fieldErrors.old}>
            <Input id="old" inputMode="decimal" value={oldC} onChange={(e) => setOldC(e.target.value)} />
          </FormField>
          <FormField label="New annual CTC / gross (₹)" id="new" error={fieldErrors.new}>
            <Input id="new" inputMode="decimal" value={newC} onChange={(e) => setNewC(e.target.value)} />
          </FormField>
          <ValidationSummary messages={errors} />
          <FormActions onReset={reset} />
        </form>
      </Card>

      <section aria-live="polite" className="space-y-4">
        {!result ? (
          <div className="rounded-xl border border-dashed border-border bg-surface-subtle p-6 text-sm text-foreground-secondary">
            Enter both figures to see the hike in ₹ and %.
          </div>
        ) : (
          <ResultReveal show={!!result}>
            <PrimaryMetric label="Absolute increase (annual)" value={result.absoluteIncreaseAnnual} animate />
            {oldParsed.ok && newParsed.ok ? (
              <TwoValueCompareBar labelA="Old annual" labelB="New annual" valueA={oldParsed.value} valueB={newParsed.value} title="Old vs new (same scale)" />
            ) : null}
            <CollapsibleBreakdown>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-foreground-muted">Percent change</dt>
                  <dd className="text-lg font-semibold tabular-nums">{formatPercent(result.percentIncrease)}</dd>
                </div>
              </dl>
              {result.warnings.length > 0 ? (
                <ul className="mt-3 list-inside list-disc text-sm text-amber-900 dark:text-amber-100/90">
                  {result.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              ) : null}
            </CollapsibleBreakdown>
            <Button variant="secondary" className="min-h-11" onClick={onExplore}>
              See what this means for monthly in-hand
            </Button>
            <ShareResultPanel
              tool="salary-hike"
              path={ROUTES.salaryHikeCalculator}
              card={{
                kicker: "Salary hike",
                headline: "My headline salary hike",
                primaryValue: formatPercent(result.percentIncrease),
                primaryLabel: "change in the annual figure",
                supporting: ["Not the same as in-hand change", "Tax, PF and variable pay can change it"],
                badge: "Estimate",
                cta: "Check your real hike",
              }}
            />
          </ResultReveal>
        )}
      </section>
    </div>
  );
}

function FromPercent() {
  const [current, setCurrent] = useState("");
  const [percent, setPercent] = useState("");
  const c = parseAmount(current, { label: "Current annual salary", fallback: 0 });
  const p = parseAmount(percent, { label: "Hike percentage", fallback: 0, min: -100, max: 1000 });
  const ready = c.ok && p.ok && c.value > 0 && percent.trim() !== "";
  const revised = ready ? revisedFromPercent(c.value, p.value) : 0;
  useEffect(() => {
    if (ready) trackCalculatorUse("salaryHike");
  }, [ready]);

  return (
    <div className="space-y-4">
      <Card className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
        <MoneyField id="fp-current" label="Current annual CTC / gross (₹)" value={current} onChange={setCurrent} error={c.ok ? undefined : c.error} />
        <NumberField id="fp-percent" label="Hike (%)" value={percent} onChange={setPercent} error={p.ok ? undefined : p.error} hint="Negative for a pay cut" />
      </Card>
      <div aria-live="polite">
        {ready ? (
          <StatGrid>
            <Stat label="Revised annual figure" value={formatInr(revised)} />
            <Stat label="Change a month, before deductions" value={formatInr((revised - c.value) / 12)} />
          </StatGrid>
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-surface-subtle p-6 text-sm text-foreground-secondary">
            Enter your salary and hike percentage.
          </div>
        )}
      </div>
    </div>
  );
}

export function SalaryHikeCalculatorClient() {
  const linked = getHikeScenario(useQueryParam("scenario"));
  const [chosen, setChosen] = useState<Mode | null>(null);
  // A picked preset overrides the linked scenario; Reset clears both. `load` remounts the form.
  const [picked, setPicked] = useState<{ id: string | null; load: number }>({ id: null, load: 0 });
  const scenario = picked.id === null ? linked : getHikeScenario(picked.id);
  const mode: Mode = chosen ?? (linked ? "inhand" : "percent");

  const assumptionBullets = useMemo(
    () => [
      "Percentage change is computed as (new − old) ÷ old when old is greater than 0.",
      "Use the same definition for “CTC” in both boxes (gross vs net definitions mix easily).",
      "In-hand modes: Tax Year 2026–27 slabs, surcharge with marginal relief, PF from Basic + DA, professional tax as entered.",
      "Monthly take-home covers fixed pay only; variable pay is shown separately after its extra tax.",
      "Where you give only CTC, fixed pay is estimated by removing employer PF, gratuity accrual and variable pay (Basic assumed at 40% of CTC unless entered).",
      "Real growth = (1 + nominal growth) ÷ (1 + inflation) − 1.",
    ],
    []
  );
  const example = useMemo(() => computeSalaryHike(SALARY_HIKE_WORKED_EXAMPLE_INPUT), []);

  useEffect(() => {
    if (linked) trackEvent("scenario_loaded", { tool: "salary-hike", scenario_id: linked.id }, { once: true });
  }, [linked]);

  return (
    <CalculatorPageLayout
      slug="salaryHike"
      title="Salary hike calculator"
      intro="Find your hike percentage, then see what it really means for monthly in-hand, first-year money and inflation-adjusted pay."
    >
      <ChoiceGroup
        name="hike-mode"
        legend="What do you want to work out?"
        value={mode}
        onChange={(next) => {
          setChosen(next);
          if (next !== "percent" && next !== "from-percent") trackEvent("advanced_mode_open", { tool: "salary-hike", mode: next });
        }}
        options={MODES}
      />

      {scenario && mode === "inhand" ? (
        <p className="rounded-lg border border-border bg-surface-subtle p-3 text-sm text-foreground-secondary">
          {scenario.title}. These are fictional numbers — edit them to match your own.
        </p>
      ) : null}

      {mode === "percent" ? (
        <QuickPercent onExplore={() => setChosen("inhand")} />
      ) : mode === "from-percent" ? (
        <FromPercent />
      ) : (
        <AdvancedHike
          key={`${mode}-${scenario?.id ?? "own"}-${picked.load}`}
          mode={mode}
          initial={scenario?.values}
          scenarioId={scenario?.id}
          onReset={() => setPicked((p) => ({ id: "", load: p.load }))}
        />
      )}

      <section aria-label="Illustrative scenarios" className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">Try an illustrative scenario</h2>
        <div className="flex flex-wrap gap-2">
          {HIKE_SCENARIOS.map((s) => (
            <Button
              key={s.id}
              variant="secondary"
              className="min-h-11 text-left"
              onClick={() => {
                setPicked((p) => ({ id: s.id, load: p.load + 1 }));
                setChosen("inhand");
                trackEvent("scenario_loaded", { tool: "salary-hike", scenario_id: s.id });
              }}
            >
              {s.title.replace("Illustrative: ", "")}
            </Button>
          ))}
        </div>
        <p className="text-sm text-foreground-secondary">
          Changing cities too? Use the{" "}
          <Link href={ROUTES.salaryCityComparison} className="underline underline-offset-2">salary vs city calculator</Link>
          . Drafting the ask? Open the{" "}
          <Link href={ROUTES.salaryNegotiation} className="underline underline-offset-2">negotiation pack</Link>.
        </p>
      </section>

      <OfferReviewCta placement="salary_hike_result" />

      <AssumptionsBlock bullets={assumptionBullets} />

      <WorkedExample>
        <p>
          Engine snapshot: old {formatInr(SALARY_HIKE_WORKED_EXAMPLE_INPUT.oldAnnualCtc)}/year → new{" "}
          {formatInr(SALARY_HIKE_WORKED_EXAMPLE_INPUT.newAnnualCtc)}/year → increase{" "}
          {formatInr(example.absoluteIncreaseAnnual)}/year ({formatPercent(example.percentIncrease)}).
        </p>
      </WorkedExample>

      <FaqSection
        items={[
          {
            question: "Does this include variable pay?",
            answer:
              "In the quick percentage mode, only if you include variable pay consistently in both numbers. The in-hand modes ask for variable pay separately and show 0%, your expected payout and 100%.",
          },
          {
            question: "How is the inflation-adjusted hike calculated?",
            answer:
              "Real growth = (1 + nominal growth) ÷ (1 + inflation) − 1. Simply subtracting inflation from the hike overstates real growth slightly. The inflation rate is your assumption.",
          },
          {
            question: "Why is my in-hand hike lower than my CTC hike?",
            answer:
              "Part of a CTC increase can go to employer PF, gratuity, insurance or variable pay, and higher income can move into higher tax slabs. The in-hand mode shows each effect.",
          },
        ]}
      />
    </CalculatorPageLayout>
  );
}
