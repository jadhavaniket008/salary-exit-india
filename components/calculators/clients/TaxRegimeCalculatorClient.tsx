"use client";

import { useMemo, useState } from "react";
import { Card, FormField, Input } from "@/components/ui";
import { TaxRegimeCompareBars } from "@/components/charts/TaxRegimeCompareBars";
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
import { CalculatorSalaryEnoughSpotlight } from "@/components/content/CalculatorSalaryEnoughSpotlight";
import { trackCalculatorUse } from "@/lib/analytics/client";
import { CalculatorShare } from "@/components/sharing/CalculatorShare";
import { taxRegimeCards } from "@/lib/sharing/calculator-cards";
import { compareTaxRegimes, TAX_REGIME_WORKED_EXAMPLE_INPUT } from "@/lib/calculators/tax-regime-comparison";
import { AgeBandField } from "@/components/calculators/ProfessionalTaxStateFields";
import type { ResidentAgeBand } from "@/lib/config/financial-year";
import { DEFAULT_TAX_SETTINGS } from "@/lib/config";
import { formatInr, formatInrPlain } from "@/lib/format-inr";
import { sanitizeNumber } from "@/lib/validation/sanitize";
import { assertNonNegative } from "@/lib/validation/validators";
import { focusFirstInvalidField } from "@/lib/validation/focus-first-invalid";
import type { TaxComparisonOutput } from "@/types/tax";

const fy = DEFAULT_TAX_SETTINGS.financialYear;

export function TaxRegimeCalculatorClient() {
  const [gross, setGross] = useState("");
  const [pf, setPf] = useState("");
  const [other80c, setOther80c] = useState("");
  const [hra, setHra] = useState("");
  const [pt, setPt] = useState("");
  const [ageBand, setAgeBand] = useState<ResidentAgeBand>("under60");

  const [errors, setErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<TaxComparisonOutput | null>(null);
  const [showResult, setShowResult] = useState(false);

  const assumptionBullets = useMemo(
    () => [
      `Uses ${fy.label} slab tables configured in code.`,
      `Section 156 rebates (Income Tax Act, 2025; earlier Section 87A) are simplified (old: up to ₹${formatInrPlain(fy.rebate87AOldRegimeMax)} when taxable ≤ ₹${formatInrPlain(fy.rebate87AOldRegimeIncomeLimit)}; new: full rebate when taxable ≤ ₹${formatInrPlain(fy.rebate87ANewRegimeIncomeLimit)}, with marginal relief just above it).`,
      `Surcharge above ₹50 lakh taxable income is included; perquisites, special-rate income and alternate minimum tax are not modeled.`,
    ],
    []
  );

  const regimeWorkedExample = useMemo(() => compareTaxRegimes(TAX_REGIME_WORKED_EXAMPLE_INPUT), []);

  function reset() {
    setGross("");
    setPf("");
    setOther80c("");
    setHra("");
    setPt("");
    setAgeBand("under60");
    setErrors([]);
    setFieldErrors({});
    setResult(null);
    setShowResult(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: string[] = [];
    const nextFieldErrors: Record<string, string> = {};

    const g = sanitizeNumber(gross, { label: "Annual gross salary" });
    if (!g.ok) {
      nextErrors.push(g.error);
      nextFieldErrors.gross = g.error;
    } else {
      const nn = assertNonNegative("Annual gross salary", g.value);
      if (nn) {
        nextErrors.push(nn);
        nextFieldErrors.gross = nn;
      }
    }

    const pfVal =
      pf.trim() === "" ? { ok: true as const, value: 0 } : sanitizeNumber(pf, { label: "Employee PF (annual)" });
    if (!pfVal.ok) {
      nextErrors.push(pfVal.error);
      nextFieldErrors.pf = pfVal.error;
    } else {
      const nn = assertNonNegative("Employee PF (annual)", pfVal.value);
      if (nn) {
        nextErrors.push(nn);
        nextFieldErrors.pf = nn;
      }
    }

    const oVal =
      other80c.trim() === ""
        ? { ok: true as const, value: 0 }
        : sanitizeNumber(other80c, { label: "Other 80C (annual)" });
    if (!oVal.ok) {
      nextErrors.push(oVal.error);
      nextFieldErrors.o80c = oVal.error;
    } else {
      const nn = assertNonNegative("Other 80C (annual)", oVal.value);
      if (nn) {
        nextErrors.push(nn);
        nextFieldErrors.o80c = nn;
      }
    }

    const hVal =
      hra.trim() === "" ? { ok: true as const, value: 0 } : sanitizeNumber(hra, { label: "HRA exemption (annual)" });
    if (!hVal.ok) {
      nextErrors.push(hVal.error);
      nextFieldErrors.hra = hVal.error;
    } else {
      const nn = assertNonNegative("HRA exemption (annual)", hVal.value);
      if (nn) {
        nextErrors.push(nn);
        nextFieldErrors.hra = nn;
      }
    }

    const ptVal =
      pt.trim() === "" ? { ok: true as const, value: 0 } : sanitizeNumber(pt, { label: "Professional tax (annual)" });
    if (!ptVal.ok) {
      nextErrors.push(ptVal.error);
      nextFieldErrors.pt = ptVal.error;
    } else {
      const nn = assertNonNegative("Professional tax (annual)", ptVal.value);
      if (nn) {
        nextErrors.push(nn);
        nextFieldErrors.pt = nn;
      }
    }

    setErrors(nextErrors);
    setFieldErrors(nextFieldErrors);
    if (nextErrors.length > 0) {
      setResult(null);
      setShowResult(false);
      focusFirstInvalidField(["gross", "pf", "o80c", "hra", "pt"], nextFieldErrors);
      return;
    }

    const out = compareTaxRegimes({
      annualGrossSalary: g.ok ? g.value : 0,
      employeePfAnnual: pfVal.ok ? pfVal.value : 0,
      otherChapterVIADeductionsAnnual: oVal.ok ? oVal.value : 0,
      hraExemptionAnnual: hVal.ok ? hVal.value : 0,
      professionalTaxAnnual: ptVal.ok ? ptVal.value : 0,
      ageBand,
    });
    setResult(out);
    setShowResult(true);
    trackCalculatorUse("taxRegime");
  }

  const savings =
    result &&
    Math.abs(result.oldRegime.totalTaxAnnual - result.newRegime.totalTaxAnnual);

  return (
    <CalculatorPageLayout
      slug="taxRegime"
      title="Compare old vs new income tax (India salaried)"
      intro="See which regime likely leaves more annual cash after income tax + cess for the same gross — old side can include PF in 80C, other 80C, and HRA exemption you type in. This is a planning estimate only: no proofs, and it will not match your Form 130 (earlier Form 16)."
    >
      <section
        aria-labelledby="tax-reality-check-heading"
        className="space-y-3 rounded-2xl border border-indigo-200/90 bg-indigo-50/50 p-4 dark:border-indigo-900/40 dark:bg-indigo-950/30"
      >
        <h2 id="tax-reality-check-heading" className="text-base font-semibold text-indigo-950 dark:text-indigo-100">
          Reality check
        </h2>
        <p className="text-sm leading-relaxed text-indigo-950/90 dark:text-indigo-100/90">
          Most people don&apos;t feel &quot;tax regime&quot; in the abstract — they feel rent, EMIs, and whether anything is left at month-end. This screen only answers{" "}
          <strong>which regime taxes your salary harder in our simplified model</strong>. If old regime wins here but you hate collecting proofs, that&apos;s a real-life cost this math ignores.
        </p>
        <p className="text-sm leading-relaxed text-indigo-950/90 dark:text-indigo-100/90">
          New regime often looks clean until you remember you&apos;re not modeling full HRA, home loan, or NPS the way your CA would. Use the result as a directional nudge, then talk to someone qualified before locking declarations for the year.
        </p>
      </section>

      <CalculatorSalaryEnoughSpotlight variant="tax" />

      <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-950 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-100">
        <p className="font-semibold">Not tax filing advice</p>
        <p className="mt-1">
          Use this only as a planning estimate. Actual tax depends on proofs, employer
          calculations, and other income.
        </p>
      </div>

      <p className="text-sm text-foreground-secondary">
        Outputs are <strong>annualized estimates</strong> — see the accuracy card for regime limits in this engine.
      </p>

      <RequiredInputsCallout
        items={[
          "Annual gross salary (₹)",
          "Optional: employee PF (annual) for old-regime 80C cap",
          "Optional: other 80C (annual)",
          "Optional: HRA exemption (annual) — typically for old regime context",
          "Optional: professional tax paid in the year (deductible in the old regime only)",
        ]}
      />

      <Card className="space-y-6 p-6">
        <form className="space-y-5" onSubmit={onSubmit} noValidate>
          <FormField label="Annual gross salary (₹)" id="gross" error={fieldErrors.gross}>
            <Input id="gross" inputMode="decimal" value={gross} onChange={(e) => setGross(e.target.value)} />
          </FormField>
          <AgeBandField value={ageBand} onChange={setAgeBand} />

          <FormField
            label="Employee PF (annual, ₹)"
            id="pf"
            hint="Counted toward the 80C cap in the old-regime path."
            error={fieldErrors.pf}
          >
            <Input id="pf" inputMode="decimal" value={pf} onChange={(e) => setPf(e.target.value)} placeholder="0" />
          </FormField>

          <FormField label="Other 80C (annual, ₹)" id="o80c" error={fieldErrors.o80c}>
            <Input id="o80c" inputMode="decimal" value={other80c} onChange={(e) => setOther80c(e.target.value)} placeholder="0" />
          </FormField>

          <FormField
            label="HRA exemption (annual, ₹)"
            id="hra"
            hint="Optional. If you are not claiming HRA in old regime, leave 0."
            error={fieldErrors.hra}
          >
            <Input id="hra" inputMode="decimal" value={hra} onChange={(e) => setHra(e.target.value)} placeholder="0" />
          </FormField>

          <FormField
            label="Professional tax (annual, ₹)"
            id="pt"
            hint="Optional. At most ₹2,500 a year. Deducted in the old regime only."
            error={fieldErrors.pt}
          >
            <Input id="pt" inputMode="decimal" value={pt} onChange={(e) => setPt(e.target.value)} placeholder="0" />
          </FormField>

          <ValidationSummary messages={errors} />
          <FormActions onReset={reset} />
        </form>
      </Card>

      <section aria-live="polite" className="space-y-4">
        {!showResult || !result ? (
          <div className="rounded-xl border border-dashed border-border bg-surface-subtle p-6 text-sm text-foreground-secondary">
            Enter gross salary (and optional deductions) to compare regimes.
          </div>
        ) : (
          <ResultReveal show={showResult && !!result}>
            <PrimaryMetric
              label="Estimated annual tax difference (absolute)"
              value={savings ?? 0}
              animate
              helperText="Gap between two modeled regime totals (each rounded through slabs/rebates) — not a precise statutory determination."
            />

            {result ? (
              <TaxRegimeCompareBars
                oldTaxAnnual={result.oldRegime.totalTaxAnnual}
                newTaxAnnual={result.newRegime.totalTaxAnnual}
              />
            ) : null}

            <CollapsibleBreakdown defaultOpen>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs font-semibold uppercase text-foreground-muted">Old regime</p>
                  <p className="mt-2 text-sm text-foreground-secondary">Taxable income</p>
                  <p className="text-lg font-semibold tabular-nums">{formatInr(result.oldRegime.taxableIncomeAnnual)}</p>
                  <p className="mt-2 text-sm text-foreground-secondary">Total tax + cess</p>
                  <p className="text-lg font-semibold tabular-nums">{formatInr(result.oldRegime.totalTaxAnnual)}</p>
                  {result.oldRegime.surcharge > 0 ? (
                    <p className="text-xs text-foreground-muted">Includes surcharge of {formatInr(result.oldRegime.surcharge)}</p>
                  ) : null}
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs font-semibold uppercase text-foreground-muted">New regime</p>
                  <p className="mt-2 text-sm text-foreground-secondary">Taxable income</p>
                  <p className="text-lg font-semibold tabular-nums">{formatInr(result.newRegime.taxableIncomeAnnual)}</p>
                  <p className="mt-2 text-sm text-foreground-secondary">Total tax + cess</p>
                  <p className="text-lg font-semibold tabular-nums">{formatInr(result.newRegime.totalTaxAnnual)}</p>
                  {result.newRegime.surcharge > 0 ? (
                    <p className="text-xs text-foreground-muted">Includes surcharge of {formatInr(result.newRegime.surcharge)}</p>
                  ) : null}
                </div>
              </div>
              <p className="mt-3 text-sm text-foreground-secondary">
                Lower regime in this model: <strong>{result.lowerRegime}</strong>.{" "}
                Absolute gap: <strong>{formatInr(result.annualSavingsIfChooseLower)}</strong>.
              </p>
              <ul className="mt-3 list-inside list-disc text-sm text-amber-900 dark:text-amber-100/90">
                {result.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </CollapsibleBreakdown>
            <CalculatorShare
              tool="tax-regime"
              path={ROUTES.oldVsNewTaxRegimeCalculator}
              cards={taxRegimeCards({ lowerRegime: result.lowerRegime, annualDifference: result.annualSavingsIfChooseLower })}
            />
            <ResultNextSteps path={ROUTES.oldVsNewTaxRegimeCalculator} className="mt-4" />
          </ResultReveal>
        )}
      </section>

      <AssumptionsBlock bullets={assumptionBullets} />

      <WorkedExample>
        <p>
          Engine snapshot: gross {formatInr(TAX_REGIME_WORKED_EXAMPLE_INPUT.annualGrossSalary)}/year, employee PF{" "}
          {formatInr(TAX_REGIME_WORKED_EXAMPLE_INPUT.employeePfAnnual ?? 0)}, other 80C{" "}
          {formatInr(TAX_REGIME_WORKED_EXAMPLE_INPUT.otherChapterVIADeductionsAnnual ?? 0)}, HRA exemption{" "}
          {formatInr(TAX_REGIME_WORKED_EXAMPLE_INPUT.hraExemptionAnnual ?? 0)}. Estimated total tax + cess: old regime{" "}
          {formatInr(regimeWorkedExample.oldRegime.totalTaxAnnual)}, new regime{" "}
          {formatInr(regimeWorkedExample.newRegime.totalTaxAnnual)} (simplified model; not filing output).
        </p>
      </WorkedExample>

      <FaqSection
        items={[
          {
            question: "Should I choose the regime with lower tax here?",
            answer:
              "Not automatically. This tool ignores many real-world factors. Your employer's regime choice, deductions, and long-term plans matter.",
          },
          {
            question: "Why doesn't this match Form 130 (Form 16)?",
            answer:
              "Form 130 (earlier Form 16) uses actual TDS, proofs, and payroll timing. This is an annualized simplified model.",
          },
        ]}
      />
    </CalculatorPageLayout>
  );
}

