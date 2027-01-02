"use client";

import { useMemo, useState } from "react";
import { Card, FormField, Input } from "@/components/ui";
import { HraThreeTestsBar } from "@/components/charts/HraThreeTestsBar";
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
import { CalculatorShare } from "@/components/sharing/CalculatorShare";
import { hraCards } from "@/lib/sharing/calculator-cards";
import { computeHraExemption, HRA_WORKED_EXAMPLE_INPUT } from "@/lib/calculators/hra";
import { DEFAULT_HRA_ASSUMPTIONS } from "@/lib/config/hra";
import { formatInr } from "@/lib/format-inr";
import { sanitizeNumber } from "@/lib/validation/sanitize";
import { assertNonNegative } from "@/lib/validation/validators";
import { focusFirstInvalidField } from "@/lib/validation/focus-first-invalid";
import type { HraOutput } from "@/types/hra";

export function HraCalculatorClient() {
  const [basic, setBasic] = useState("");
  const [da, setDa] = useState("");
  const [hra, setHra] = useState("");
  const [rent, setRent] = useState("");
  const [metro, setMetro] = useState(true);
  const [city, setCity] = useState("mumbai");
  const [taxYear, setTaxYear] = useState<"ty2026_27" | "upToAy2026_27">("ty2026_27");

  const [errors, setErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<HraOutput | null>(null);
  const [showResult, setShowResult] = useState(false);

  const assumptionBullets = useMemo(
    () => [
      `The eight cities listed in Rule 279 use ${DEFAULT_HRA_ASSUMPTIONS.metroPercentOfSalary * 100}% of (Basic+DA); all other places use ${DEFAULT_HRA_ASSUMPTIONS.nonMetroPercentOfSalary * 100}%.`,
      `Rent test uses rent − ${DEFAULT_HRA_ASSUMPTIONS.rentMinusPercentOfSalary * 100}% of (Basic+DA).`,
      `Exemption is the minimum of the three statutory tests (earlier Section 10(13A)).`,
    ],
    []
  );

  const hraWorkedExample = useMemo(() => computeHraExemption(HRA_WORKED_EXAMPLE_INPUT), []);
  const hraReceivedAnnual = useMemo(() => sanitizeNumber(hra), [hra]);

  function reset() {
    setBasic("");
    setDa("");
    setHra("");
    setRent("");
    setMetro(true);
    setCity("mumbai");
    setTaxYear("ty2026_27");
    setErrors([]);
    setFieldErrors({});
    setResult(null);
    setShowResult(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: string[] = [];
    const nextFieldErrors: Record<string, string> = {};

    const fields = [
      { id: "basic", name: "Basic salary (annual)", raw: basic },
      { id: "da", name: "Dearness allowance (annual)", raw: da },
      { id: "hra", name: "HRA received (annual)", raw: hra },
      { id: "rent", name: "Rent paid (annual)", raw: rent },
    ] as const;

    const values: number[] = [];
    for (const f of fields) {
      const s = sanitizeNumber(f.raw, { label: f.name });
      if (!s.ok) {
        nextErrors.push(s.error);
        nextFieldErrors[f.id] = s.error;
      } else {
        const nn = assertNonNegative(f.name, s.value);
        if (nn) {
          nextErrors.push(nn);
          nextFieldErrors[f.id] = nn;
        }
        values.push(s.value);
      }
    }

    setErrors(nextErrors);
    setFieldErrors(nextFieldErrors);
    if (nextErrors.length > 0) {
      setResult(null);
      setShowResult(false);
      focusFirstInvalidField(["basic", "da", "hra", "rent"], nextFieldErrors);
      return;
    }

    const [b, d, h, r] = values;
    const out = computeHraExemption({
      basicAnnual: b,
      dearnessAllowanceAnnual: d,
      hraReceivedAnnual: h,
      rentPaidAnnual: r,
      metroCity: metro,
      city: metro ? city : "other",
      taxYear,
    });
    setResult(out);
    setShowResult(true);
    trackCalculatorUse("hra");
  }

  return (
    <CalculatorPageLayout
      slug="hra"
      title="HRA exemption calculator"
      intro="Estimate HRA exemption using the three-part test (actual HRA, rent minus 10% salary, and salary percentage cap). This is typically relevant under the old tax regime."
    >
      <p className="text-sm text-foreground-secondary">
        The three tests are computed from your inputs — see the accuracy card for regime and payroll caveats.
      </p>

      <RequiredInputsCallout
        items={[
          "Basic salary (annual, ₹)",
          "DA (annual, ₹) — if part of retirement benefits",
          "HRA received (annual, ₹)",
          "Rent paid (annual, ₹)",
          "City (for the 50% / 40% test)",
        ]}
      />

      <Card className="space-y-6 p-6">
        <form className="space-y-5" onSubmit={onSubmit} noValidate>
          <FormField label="Basic salary (annual, ₹)" id="basic" error={fieldErrors.basic}>
            <Input id="basic" inputMode="decimal" value={basic} onChange={(e) => setBasic(e.target.value)} />
          </FormField>
          <FormField
            label="Dearness allowance (annual, ₹)"
            id="da"
            hint="Use 0 if DA is not part of retirement benefits in your context."
            error={fieldErrors.da}
          >
            <Input id="da" inputMode="decimal" value={da} onChange={(e) => setDa(e.target.value)} placeholder="0" />
          </FormField>
          <FormField label="HRA received (annual, ₹)" id="hra" error={fieldErrors.hra}>
            <Input id="hra" inputMode="decimal" value={hra} onChange={(e) => setHra(e.target.value)} />
          </FormField>
          <FormField label="Rent paid (annual, ₹)" id="rent" error={fieldErrors.rent}>
            <Input id="rent" inputMode="decimal" value={rent} onChange={(e) => setRent(e.target.value)} />
          </FormField>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-foreground">
              Tax year and city (for 50% / 40% test)
            </legend>
            <label className="block text-sm">
              Tax year
              <select
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                value={taxYear}
                onChange={(e) => setTaxYear(e.target.value as "ty2026_27" | "upToAy2026_27")}
              >
                <option value="ty2026_27">Tax Year 2026–27 (eight 50% cities)</option>
                <option value="upToAy2026_27">Up to AY 2026–27 (four 50% cities)</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={metro} onChange={(e) => setMetro(e.target.checked)} />
              Accommodation is in a listed 50% city
            </label>
            {metro ? (
              <select
                aria-label="50% city"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                <option value="mumbai">Mumbai</option>
                <option value="delhi">Delhi</option>
                <option value="kolkata">Kolkata</option>
                <option value="chennai">Chennai</option>
                <option value="hyderabad">Hyderabad</option>
                <option value="pune">Pune</option>
                <option value="ahmedabad">Ahmedabad</option>
                <option value="bengaluru">Bengaluru</option>
              </select>
            ) : null}
            <p className="text-xs text-foreground-muted">
              From Tax Year 2026–27 the 50% cities are Mumbai, Delhi, Kolkata, Chennai, Hyderabad, Pune, Ahmedabad and Bengaluru. Up to AY 2026–27 only the first four cities used 50%.
            </p>
          </fieldset>

          <ValidationSummary messages={errors} />
          <FormActions onReset={reset} />
        </form>
      </Card>

      <section aria-live="polite" className="space-y-4">
        {!showResult || !result ? (
          <div className="rounded-xl border border-dashed border-border bg-surface-subtle p-6 text-sm text-foreground-secondary">
            Fill all annual amounts to compute the minimum of the three tests.
          </div>
        ) : (
          <ResultReveal show={showResult && !!result}>
            <PrimaryMetric
              label="Estimated HRA exemption (annual)"
              value={result.exemptionAnnual}
              animate
            />
            {result ? (
              <HraThreeTestsBar
                test1ActualHra={hraReceivedAnnual.ok ? hraReceivedAnnual.value : 0}
                test2RentMinus={result.testRentMinus10Percent}
                test3SalaryCap={result.testSalaryPercentCap}
                exemption={result.exemptionAnnual}
              />
            ) : null}
            <CollapsibleBreakdown>
              <dl className="grid gap-3 text-sm">
                <div>
                  <dt className="text-foreground-muted">Test 1 — Actual HRA received</dt>
                  <dd className="tabular-nums font-medium">
                    {formatInr(
                      (() => {
                        const s = sanitizeNumber(hra);
                        return s.ok ? s.value : 0;
                      })()
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-foreground-muted">Test 2 — Rent − 10% of (Basic+DA)</dt>
                  <dd className="tabular-nums font-medium">{formatInr(result.testRentMinus10Percent)}</dd>
                </div>
                <div>
                  <dt className="text-foreground-muted">Test 3 — {metro ? "50%" : "40%"} of (Basic+DA)</dt>
                  <dd className="tabular-nums font-medium">{formatInr(result.testSalaryPercentCap)}</dd>
                </div>
              </dl>
              <ul className="mt-3 list-inside list-disc text-sm text-amber-900 dark:text-amber-100/90">
                {result.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </CollapsibleBreakdown>
            <CalculatorShare
              tool="hra"
              path={ROUTES.hraCalculator}
              cards={hraCards({ exemptionAnnual: result.exemptionAnnual, hraReceivedAnnual: hraReceivedAnnual.ok ? hraReceivedAnnual.value : 0 })}
            />
            <ResultNextSteps path={ROUTES.hraCalculator} className="mt-4" />
          </ResultReveal>
        )}
      </section>

      <AssumptionsBlock bullets={assumptionBullets} />

      <WorkedExample>
        <p>
          Engine snapshot: Basic {formatInr(HRA_WORKED_EXAMPLE_INPUT.basicAnnual)}/year, DA{" "}
          {formatInr(HRA_WORKED_EXAMPLE_INPUT.dearnessAllowanceAnnual)}/year, HRA received{" "}
          {formatInr(HRA_WORKED_EXAMPLE_INPUT.hraReceivedAnnual)}/year, rent{" "}
          {formatInr(HRA_WORKED_EXAMPLE_INPUT.rentPaidAnnual)}/year, in a 50% city. Annual exemption (min of three tests){" "}
          {formatInr(hraWorkedExample.exemptionAnnual)}.
        </p>
      </WorkedExample>

      <FaqSection
        items={[
          {
            question: "Is this valid under the new regime?",
            answer:
              "HRA exemption is generally a feature of the old regime tax computation. Treat this as a planning reference for rent vs HRA structuring.",
          },
        ]}
      />
    </CalculatorPageLayout>
  );
}

