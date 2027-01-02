"use client";

import { useMemo, useState } from "react";
import { Card, FormField, Input } from "@/components/ui";
import { GratuityExemptBar } from "@/components/charts/GratuityExemptBar";
import { ResultReveal } from "@/components/motion/ResultReveal";
import { ResultNextSteps } from "@/components/content/ResultNextSteps";
import { ROUTES } from "@/lib/routes";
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
import { trackCalculatorUse } from "@/lib/analytics/client";
import { computeGratuity, GRATUITY_WORKED_EXAMPLE_INPUT } from "@/lib/calculators/gratuity";
import { DEFAULT_GRATUITY_ASSUMPTIONS } from "@/lib/config/gratuity";
import { formatInr } from "@/lib/format-inr";
import { sanitizeNumber } from "@/lib/validation/sanitize";
import { assertNonNegative } from "@/lib/validation/validators";
import { focusFirstInvalidField } from "@/lib/validation/focus-first-invalid";
import type { GratuityOutput } from "@/types/gratuity";

export function GratuityCalculatorClient() {
  const [monthly, setMonthly] = useState("");
  const [years, setYears] = useState("");
  const [covered, setCovered] = useState(true);
  const [government, setGovernment] = useState(false);

  const [errors, setErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<GratuityOutput | null>(null);
  const [showResult, setShowResult] = useState(false);

  const workedExample = useMemo(
    () => computeGratuity(GRATUITY_WORKED_EXAMPLE_INPUT),
    []
  );

  const assumptionBullets = useMemo(
    () => [
      `Formula: (${DEFAULT_GRATUITY_ASSUMPTIONS.gratuityDaysPerYear}/${DEFAULT_GRATUITY_ASSUMPTIONS.daysInMonthBasis}) × last drawn monthly salary × years of service.`,
      `Tax-exempt slice for covered employers is capped at ${formatInr(DEFAULT_GRATUITY_ASSUMPTIONS.taxExemptCapCoveredEmployer)} in this model.`,
      `Five years is the usual threshold; qualifying fixed-term employment, death and disablement have different rules.`,
      `Enter last-drawn statutory wages after verifying the 50% allowance add-back; this calculator does not derive the wage base.`,
    ],
    []
  );

  function reset() {
    setMonthly("");
    setYears("");
    setCovered(true);
    setGovernment(false);
    setErrors([]);
    setFieldErrors({});
    setResult(null);
    setShowResult(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: string[] = [];
    const nextFieldErrors: Record<string, string> = {};

    const m = sanitizeNumber(monthly, { label: "Last drawn monthly statutory wages" });
    if (!m.ok) {
      nextErrors.push(m.error);
      nextFieldErrors.monthly = m.error;
    } else {
      const nn = assertNonNegative("Last drawn monthly salary", m.value);
      if (nn) {
        nextErrors.push(nn);
        nextFieldErrors.monthly = nn;
      }
    }

    const y = sanitizeNumber(years, { label: "Years of service" });
    if (!y.ok) {
      nextErrors.push(y.error);
      nextFieldErrors.years = y.error;
    } else {
      const nn = assertNonNegative("Years of service", y.value);
      if (nn) {
        nextErrors.push(nn);
        nextFieldErrors.years = nn;
      }
    }

    setErrors(nextErrors);
    setFieldErrors(nextFieldErrors);
    if (nextErrors.length > 0) {
      setResult(null);
      setShowResult(false);
      focusFirstInvalidField(["monthly", "years"], nextFieldErrors);
      return;
    }

    const out = computeGratuity({
      lastDrawnMonthlySalary: m.ok ? m.value : 0,
      yearsOfService: y.ok ? y.value : 0,
      coveredUnderGratuityAct: covered,
      governmentEmployee: government,
    });
    setResult(out);
    setShowResult(true);
    trackCalculatorUse("gratuity");
  }

  return (
    <CalculatorPageLayout
      slug="gratuity"
      title="Gratuity calculator"
      intro="Estimate gratuity using the common statutory-style formula and a rough split between taxable and exempt amounts."
    >
      <p className="text-sm text-foreground-secondary">
        Legal/tax treatment can differ — this is a <strong>planning estimate</strong> (see accuracy card).
      </p>

      <RequiredInputsCallout
        items={[
          "Last drawn monthly statutory wages (₹)",
          "Years of service (can be fractional for rough estimates)",
          "Whether covered by statutory gratuity provisions (affects rough exemption model)",
        ]}
      />

      <Card className="space-y-6 p-6">
        <form className="space-y-5" onSubmit={onSubmit} noValidate>
          <FormField
            label="Last drawn monthly statutory wages (₹)"
            id="monthly"
            hint="Confirm Basic, DA, retaining allowance and any applicable 50% allowance add-back with payroll; this tool does not compute it."
            error={fieldErrors.monthly}
          >
            <Input id="monthly" inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} />
          </FormField>

          <FormField label="Years of service" id="years" hint="e.g. 6.5" error={fieldErrors.years}>
            <Input id="years" inputMode="decimal" value={years} onChange={(e) => setYears(e.target.value)} />
          </FormField>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">
              Employer coverage
            </legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={covered} onChange={(e) => setCovered(e.target.checked)} />
              Covered by statutory gratuity provisions (changes rounding and the exemption limit)
            </label>
            <p className="text-xs text-foreground-muted">
              Employer coverage and income-tax exemption are separate; this checkbox is only a modeling assumption.
            </p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={government} onChange={(e) => setGovernment(e.target.checked)} />
              Central or State Government employee (gratuity treated as fully exempt)
            </label>
          </fieldset>

          <ValidationSummary messages={errors} />
          <FormActions onReset={reset} />
        </form>
      </Card>

      <section aria-live="polite" className="space-y-4">
        {!showResult || !result ? (
          <div className="rounded-xl border border-dashed border-border bg-surface-subtle p-6 text-sm text-foreground-secondary">
            Enter service details to estimate gratuity and a rough exempt/taxable split.
          </div>
        ) : (
          <ResultReveal show={showResult && !!result}>
            <PrimaryMetric label="Estimated gratuity (gross)" value={result.gratuityAmount} animate />
            <GratuityExemptBar exempt={result.exemptGratuityEstimate} taxable={result.taxableGratuityEstimate} />
            <CollapsibleBreakdown>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-foreground-muted">Exempt (rough)</dt>
                  <dd className="font-medium tabular-nums">{formatInr(result.exemptGratuityEstimate)}</dd>
                </div>
                <div>
                  <dt className="text-foreground-muted">Taxable (rough)</dt>
                  <dd className="font-medium tabular-nums">{formatInr(result.taxableGratuityEstimate)}</dd>
                </div>
              </dl>
              <ul className="mt-3 list-inside list-disc text-sm text-amber-900 dark:text-amber-100/90">
                {result.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </CollapsibleBreakdown>
            <ResultNextSteps path={ROUTES.gratuityCalculator} className="mt-4" />
          </ResultReveal>
        )}
      </section>

      <AssumptionsBlock bullets={assumptionBullets} />

      <WorkedExample>
        <p>
          Illustrative inputs: last drawn {formatInr(GRATUITY_WORKED_EXAMPLE_INPUT.lastDrawnMonthlySalary)} per month,{" "}
          {GRATUITY_WORKED_EXAMPLE_INPUT.yearsOfService} years of service, covered employer. Estimated gross gratuity{" "}
          {formatInr(workedExample.gratuityAmount)}; exempt (rough) {formatInr(workedExample.exemptGratuityEstimate)};
          taxable (rough) {formatInr(workedExample.taxableGratuityEstimate)} — figures are produced by the same function
          as the live calculator above.
        </p>
      </WorkedExample>

      <FaqSection
        items={[
          {
            question: "Is the taxable amount my final tax?",
            answer:
              "No. Tax on gratuity depends on employer type, exemptions, and salary history. Consult a CA for exact treatment.",
          },
        ]}
      />
    </CalculatorPageLayout>
  );
}

