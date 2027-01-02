"use client";

import { useId, useMemo, useState } from "react";
import { Button, Card, FormField, Input } from "@/components/ui";
import { OfferInHandBars } from "@/components/charts/OfferInHandBars";
import { ResultReveal } from "@/components/motion/ResultReveal";
import { OfferReviewCta } from "@/components/monetization/OfferReviewCta";
import {
  AssumptionsBlock,
  CalculatorPageLayout,
  CollapsibleBreakdown,
  FaqSection,
  FormActions,
  RequiredInputsCallout,
  ValidationSummary,
  WorkedExample,
} from "@/components/calculators";
import { trackCalculatorUse, trackOfferCompareSubmit } from "@/lib/analytics/client";
import { trackEvent } from "@/lib/analytics/events";
import { CalculatorShare } from "@/components/sharing/CalculatorShare";
import { offerCards } from "@/lib/sharing/calculator-cards";
import { ROUTES } from "@/lib/routes";
import { compareOffers } from "@/lib/calculators/offer-comparison";
import { formatInr } from "@/lib/format-inr";
import { sanitizeNumber } from "@/lib/validation/sanitize";
import { assertNonNegative } from "@/lib/validation/validators";
import { focusFirstInvalidField } from "@/lib/validation/focus-first-invalid";
import type { OfferComparisonOutput } from "@/types/offer";

type Row = {
  id: string;
  label: string;
  ctc: string;
  inHand: string;
  tax: string;
};

function emptyOffer(): Row {
  return { id: crypto.randomUUID(), label: "", ctc: "", inHand: "", tax: "" };
}

export function OfferComparisonCalculatorClient() {
  const baseId = useId();
  const [rows, setRows] = useState<Row[]>([emptyOffer(), emptyOffer()]);

  const [errors, setErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<OfferComparisonOutput | null>(null);
  const [showResult, setShowResult] = useState(false);

  const assumptionBullets = useMemo(
    () => [
      "Ranking uses the monthly in-hand and annual CTC values you enter — it does not recompute tax inside this screen.",
      "For fair comparison, compute each offer's in-hand using the same CTC→in-hand methodology.",
      "Optional annual tax can be used for notes/ranking context if you keep it consistent across offers.",
    ],
    []
  );

  function reset() {
    setRows([emptyOffer(), emptyOffer()]);
    setErrors([]);
    setFieldErrors({});
    setResult(null);
    setShowResult(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: string[] = [];
    const nextFieldErrors: Record<string, string> = {};
    const orderedFieldIds: string[] = [];

    const offers: {
      label: string;
      annualCtc: number;
      estimatedInHandMonthly: number;
      estimatedTotalTaxAnnual?: number;
    }[] = [];

    rows.forEach((r, idx) => {
      if (
        r.label.trim() === "" &&
        r.ctc.trim() === "" &&
        r.inHand.trim() === "" &&
        r.tax.trim() === ""
      ) {
        return;
      }
      const label = r.label.trim() === "" ? `Offer ${idx + 1}` : r.label.trim();
      const ctcId = `${baseId}-ctc-${r.id}`;
      const ihId = `${baseId}-ih-${r.id}`;
      const taxId = `${baseId}-tax-${r.id}`;
      orderedFieldIds.push(ctcId, ihId, taxId);

      const ctc = sanitizeNumber(r.ctc, { label: `${label}'s annual CTC` });
      if (!ctc.ok) {
        nextErrors.push(ctc.error);
        nextFieldErrors[ctcId] = ctc.error;
      } else {
        const nn = assertNonNegative(`${label} CTC`, ctc.value);
        if (nn) {
          nextErrors.push(nn);
          nextFieldErrors[ctcId] = nn;
        }
      }

      const ih = sanitizeNumber(r.inHand, { label: `${label}'s monthly in-hand` });
      if (!ih.ok) {
        nextErrors.push(ih.error);
        nextFieldErrors[ihId] = ih.error;
      } else {
        const nn = assertNonNegative(`${label} in-hand`, ih.value);
        if (nn) {
          nextErrors.push(nn);
          nextFieldErrors[ihId] = nn;
        }
      }

      const tx =
        r.tax.trim() === ""
          ? { ok: true as const, value: undefined as number | undefined }
          : sanitizeNumber(r.tax, { label: `${label}'s annual tax` });
      if (!tx.ok) {
        nextErrors.push(tx.error);
        nextFieldErrors[taxId] = tx.error;
      } else if (tx.value !== undefined) {
        const nn = assertNonNegative(`${label} tax`, tx.value);
        if (nn) {
          nextErrors.push(nn);
          nextFieldErrors[taxId] = nn;
        }
      }

      if (ctc.ok && ih.ok && tx.ok) {
        offers.push({
          label,
          annualCtc: ctc.value,
          estimatedInHandMonthly: ih.value,
          estimatedTotalTaxAnnual: tx.value,
        });
      }
    });

    if (offers.length < 2) {
      nextErrors.push("Enter at least two offers with CTC and estimated monthly in-hand.");
    }

    setErrors(nextErrors);
    setFieldErrors(nextFieldErrors);
    if (nextErrors.length > 0) {
      setResult(null);
      setShowResult(false);
      focusFirstInvalidField(orderedFieldIds, nextFieldErrors);
      return;
    }

    const out = compareOffers({ offers });
    setResult(out);
    setShowResult(true);
    trackOfferCompareSubmit();
    trackCalculatorUse("offerComparison");
    trackEvent("scenario_compared", { tool: "offer-comparison" });
  }

  function updateRow(id: string, patch: Partial<Row>) {
    setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  return (
    <CalculatorPageLayout
      slug="offerComparison"
      title="Offer comparison calculator"
      intro="Compare offers using annual CTC and your estimated monthly in-hand (from the CTC→in-hand tool or payslip assumptions). This page ranks what you enter — it does not invent in-hand from CTC automatically."
    >
      <p className="text-sm text-foreground-secondary">
        In-hand must be estimated <strong>consistently</strong> across offers — the accuracy card explains ranking
        limits.
      </p>

      <RequiredInputsCallout
        items={[
          "At least two offers",
          "Each: label, annual CTC (₹), estimated monthly in-hand (₹)",
          "Optional: estimated annual tax (₹) if you want to track it consistently",
        ]}
      />

      <Card className="space-y-6 p-6">
        <form className="space-y-6" onSubmit={onSubmit} noValidate>
          {rows.map((row, idx) => (
            <div
              key={row.id}
              className="space-y-3 rounded-xl border border-border p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-foreground">
                  Offer {idx + 1}
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={rows.length <= 2}
                  onClick={() => setRows(rows.filter((r) => r.id !== row.id))}
                >
                  Remove
                </Button>
              </div>

              <FormField label="Label" id={`${baseId}-label-${row.id}`}>
                <Input
                  id={`${baseId}-label-${row.id}`}
                  value={row.label}
                  onChange={(e) => updateRow(row.id, { label: e.target.value })}
                  placeholder={`e.g. Company ${String.fromCharCode(65 + idx)}`}
                />
              </FormField>

              <div className="grid gap-4 sm:grid-cols-3">
                <FormField
                  label="Annual CTC (₹)"
                  id={`${baseId}-ctc-${row.id}`}
                  error={fieldErrors[`${baseId}-ctc-${row.id}`]}
                >
                  <Input
                    id={`${baseId}-ctc-${row.id}`}
                    inputMode="decimal"
                    value={row.ctc}
                    onChange={(e) => updateRow(row.id, { ctc: e.target.value })}
                  />
                </FormField>
                <FormField
                  label="Est. monthly in-hand (₹)"
                  id={`${baseId}-ih-${row.id}`}
                  hint="Use the same method for each offer."
                  error={fieldErrors[`${baseId}-ih-${row.id}`]}
                >
                  <Input
                    id={`${baseId}-ih-${row.id}`}
                    inputMode="decimal"
                    value={row.inHand}
                    onChange={(e) => updateRow(row.id, { inHand: e.target.value })}
                  />
                </FormField>
                <FormField
                  label="Est. annual tax (₹, optional)"
                  id={`${baseId}-tax-${row.id}`}
                  error={fieldErrors[`${baseId}-tax-${row.id}`]}
                >
                  <Input
                    id={`${baseId}-tax-${row.id}`}
                    inputMode="decimal"
                    value={row.tax}
                    onChange={(e) => updateRow(row.id, { tax: e.target.value })}
                    placeholder="Optional"
                  />
                </FormField>
              </div>
            </div>
          ))}

          <Button type="button" variant="secondary" onClick={() => setRows([...rows, emptyOffer()])}>
            Add offer
          </Button>

          <ValidationSummary messages={errors} />
          <FormActions onReset={reset} />
        </form>
      </Card>

      <section aria-live="polite" className="space-y-4">
        {!showResult || !result ? (
          <div className="rounded-xl border border-dashed border-border bg-surface-subtle p-6 text-sm text-foreground-secondary">
            Enter at least two comparable offers. The ranking is only as good as your in-hand estimates.
          </div>
        ) : (
          <ResultReveal show={showResult && !!result} className="space-y-4">
            <OfferInHandBars
              rows={result.rows.map((r) => ({
                label: r.label,
                inHandMonthly: r.estimatedInHandMonthly,
                rank: r.rankByInHand,
              }))}
            />
            <CollapsibleBreakdown defaultOpen title="Comparison table">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-foreground-muted">
                    <th className="py-2 pr-4 font-medium">Offer</th>
                    <th className="py-2 pr-4 font-medium">CTC</th>
                    <th className="py-2 pr-4 font-medium">In-hand / mo</th>
                    <th className="py-2 pr-4 font-medium">Rank (in-hand)</th>
                    <th className="py-2 pr-4 font-medium">Rank (CTC)</th>
                    <th className="py-2 font-medium">Tax (optional)</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((r, idx) => (
                    <tr
                      key={`${r.label}-${idx}`}
                      className="border-b border-border/50"
                    >
                      <td className="py-2 pr-4 font-medium text-foreground">
                        {r.label}
                      </td>
                      <td className="py-2 pr-4 tabular-nums">{formatInr(r.annualCtc)}</td>
                      <td className="py-2 pr-4 tabular-nums">{formatInr(r.estimatedInHandMonthly)}</td>
                      <td className="py-2 pr-4">{r.rankByInHand}</td>
                      <td className="py-2 pr-4">{r.rankByCtc}</td>
                      <td className="py-2 tabular-nums">
                        {r.estimatedTotalTaxAnnual !== undefined
                          ? formatInr(r.estimatedTotalTaxAnnual)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-foreground-secondary">
              Best by in-hand (based on your inputs):{" "}
              <strong>{result.bestByInHand || "—"}</strong>. Best by CTC:{" "}
              <strong>{result.bestByCtc || "—"}</strong>.
            </p>
            <ul className="mt-3 list-inside list-disc text-sm text-amber-900 dark:text-amber-100/90">
              {result.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </CollapsibleBreakdown>
            <CalculatorShare tool="offer-comparison" path={ROUTES.offerComparisonCalculator} cards={offerCards(result.rows)} />
          </ResultReveal>
        )}
      </section>

      {/* Optional paid review, gated by env; it never receives calculator inputs. */}
      {showResult && result && <OfferReviewCta />}

      <AssumptionsBlock bullets={assumptionBullets} />

      <WorkedExample>
        <p>
          Offer A: CTC ₹18L, in-hand ₹1,05,000/mo. Offer B: CTC ₹20L, in-hand ₹1,02,000/mo. This tool ranks by
          the numbers you believe are comparable — not by automatically recomputing tax.
        </p>
      </WorkedExample>

      <FaqSection
        items={[
          {
            question: "Can SalaryExit compute in-hand for me?",
            answer:
              "Use the CTC→in-hand calculator for each offer with consistent assumptions, then paste results here.",
          },
        ]}
      />
    </CalculatorPageLayout>
  );
}

