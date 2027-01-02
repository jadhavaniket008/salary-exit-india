"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BulkOfferCalculator } from "@/components/business/BulkOfferCalculator";
import { OfferFieldsForm } from "@/components/business/OfferFieldsForm";
import { OfferSummaryDocument } from "@/components/business/OfferSummaryDocument";
import { CompareTable, Disclosure, Stat, StatGrid } from "@/components/tools/fields";
import { Button, FormField, Input } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import {
  computeOffer,
  EXAMPLE_ALTERNATIVE,
  EXAMPLE_OFFER,
  OFFER_RULE_LABEL,
  validateOfferFields,
  type OfferFieldErrors,
  type OfferFields,
  type OfferValidation,
} from "@/lib/business/offer";
import { formatInr } from "@/lib/format-inr";
import { formatSignedInr } from "@/lib/financial/money";

const TOOL = "recruiterDemo";
const DEFAULT_ACCENT = "#1a6b45";
const EMPTY_OFFER: OfferFields = {
  roleTitle: "",
  fixedCtc: "",
  variablePay: "",
  joiningBonus: "",
  basicSharePercent: "40",
  regime: "new",
};

const PRINT_CSS = `
.se-print-root { display: none; }
@media print {
  @page { margin: 14mm; }
  html, body { display: block !important; background: #fff !important; }
  body > *:not(.se-print-root) { display: none !important; }
  .se-print-root { display: block !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`;

/** Untouched required fields are not reported as errors. */
function visibleErrors(fields: OfferFields, validation: OfferValidation): OfferFieldErrors {
  if (validation.ok) return {};
  const errors = { ...validation.errors };
  if (fields.roleTitle === "") delete errors.roleTitle;
  if (fields.fixedCtc === "") delete errors.fixedCtc;
  return errors;
}

function markStarted() {
  trackEvent("business_demo_started", { tool: TOOL }, { once: true });
  trackEvent("calculator_started", { tool: TOOL }, { once: true });
}

export function RecruiterDemoClient() {
  const [offer, setOffer] = useState<OfferFields>(EMPTY_OFFER);
  const [other, setOther] = useState<OfferFields>(EMPTY_OFFER);
  const [illustrative, setIllustrative] = useState(false);
  const [company, setCompany] = useState("");
  const [accent, setAccent] = useState(DEFAULT_ACCENT);
  const [printJob, setPrintJob] = useState<{ id: number; date: string } | null>(null);
  const [compareOpened, setCompareOpened] = useState(false);

  const validation = validateOfferFields(offer);
  const result = validation.ok ? computeOffer(validation.value) : null;

  // The comparison is about structures, so it does not need a role title.
  const first = validateOfferFields({ ...offer, roleTitle: "Structure A" });
  const second = validateOfferFields({ ...other, roleTitle: "Structure B" });
  const comparison = first.ok && second.ok
    ? { a: first.value, b: second.value, ra: computeOffer(first.value), rb: computeOffer(second.value) }
    : null;

  const hasResult = result !== null;
  const hasComparison = comparison !== null;
  const completed = useCallback(() => {
    trackEvent("calculator_use", { tool: TOOL }, { once: true });
  }, []);

  useEffect(() => {
    if (hasResult) completed();
  }, [hasResult, completed]);

  // The example fills both structures, so wait until the comparison has actually been opened.
  useEffect(() => {
    if (compareOpened && hasComparison) trackEvent("scenario_compared", { tool: TOOL }, { once: true });
  }, [compareOpened, hasComparison]);

  useEffect(() => {
    if (!printJob) return;
    const done = () => setPrintJob(null);
    window.addEventListener("afterprint", done);
    window.print();
    return () => window.removeEventListener("afterprint", done);
  }, [printJob]);

  const edit = (set: typeof setOffer) => (patch: Partial<OfferFields>) => {
    markStarted();
    setIllustrative(false);
    set((current) => ({ ...current, ...patch }));
  };

  function loadExample() {
    markStarted();
    trackEvent("scenario_loaded", { tool: TOOL, scenario_id: "recruiter_example" });
    setOffer(EXAMPLE_OFFER);
    setOther(EXAMPLE_ALTERNATIVE);
    setIllustrative(true);
  }

  function reset() {
    setOffer(EMPTY_OFFER);
    setOther(EMPTY_OFFER);
    setIllustrative(false);
    setCompany("");
    setAccent(DEFAULT_ACCENT);
    setPrintJob(null);
  }

  function print() {
    trackEvent("report_downloaded", { tool: TOOL, format: "print" });
    const date = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    setPrintJob((job) => ({ id: (job?.id ?? 0) + 1, date }));
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="offer-heading" className="space-y-4 rounded-xl border border-border bg-surface p-4 sm:p-6">
        <h2 id="offer-heading" className="text-lg font-semibold text-foreground">Offer explanation</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="min-h-11" onClick={loadExample}>Load example</Button>
          <Button variant="ghost" className="min-h-11" onClick={reset}>Reset</Button>
        </div>
        {illustrative ? (
          <p className="text-xs text-foreground-secondary">Illustrative example: the role and figures are fictional.</p>
        ) : null}
        <OfferFieldsForm idPrefix="offer" showRole values={offer} errors={visibleErrors(offer, validation)} onChange={edit(setOffer)} />
      </section>

      <div aria-live="polite">
        {result ? (
          <div className="space-y-2">
            <p className="text-xs text-foreground-secondary">
              Estimate · {offer.regime === "new" ? "New" : "Old"} regime · {OFFER_RULE_LABEL}
            </p>
            <StatGrid>
              <Stat label="Monthly take-home from fixed pay" value={formatInr(result.monthlyTakeHome)} tone="positive" />
              <Stat label="First-year cash after tax" value={formatInr(result.firstYearCash)} helper="Includes full variable pay and the joining bonus" />
              <Stat label="Recurring annual cash after tax" value={formatInr(result.recurringAnnualCash)} helper="Without the joining bonus" />
              <Stat label="Estimated annual income tax" value={formatInr(result.annualTax)} />
            </StatGrid>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border-strong p-4 text-sm text-foreground-secondary">
            Enter a role title and fixed CTC, or load the example, to see the candidate summary.
          </p>
        )}
      </div>

      {validation.ok && result ? (
        <section aria-labelledby="preview-heading" className="space-y-4">
          <h2 id="preview-heading" className="text-lg font-semibold text-foreground">Candidate summary preview</h2>
          <Disclosure title="White-label preview (company name and colour)" onOpen={() => trackEvent("advanced_mode_open", { tool: TOOL }, { once: true })}>
            <FormField id="brand-company" label="Company display name (optional)" hint="Kept only in this page’s memory and cleared on reload.">
              <Input id="brand-company" autoComplete="off" maxLength={60} value={company} onChange={(e) => { markStarted(); setCompany(e.target.value); }} />
            </FormField>
            <FormField id="brand-accent" label="Accent colour">
              <input
                id="brand-accent"
                type="color"
                value={accent}
                onChange={(e) => { markStarted(); setAccent(e.target.value); }}
                className="block h-11 w-20 cursor-pointer rounded-lg border border-border-strong bg-surface"
              />
            </FormField>
          </Disclosure>
          <OfferSummaryDocument input={validation.value} result={result} company={company} accent={accent} illustrative={illustrative} />
          <Button className="min-h-11" onClick={print}>Print or save as PDF</Button>
          <p className="text-xs text-foreground-muted">Opens your browser’s print dialog. Choose “Save as PDF” there.</p>
          {printJob
            ? createPortal(
                <div className="se-print-root">
                  <style>{PRINT_CSS}</style>
                  <OfferSummaryDocument input={validation.value} result={result} company={company} accent={accent} illustrative={illustrative} dateLabel={printJob.date} />
                </div>,
                document.body
              )
            : null}
        </section>
      ) : null}

      <Disclosure title="Compare two salary structures" onOpen={() => setCompareOpened(true)}>
        <p className="text-sm text-foreground-secondary">
          Structure A is the offer above. Enter structure B to see both side by side. This compares pay structures, not people.
        </p>
        <Button variant="secondary" className="min-h-11" onClick={() => { markStarted(); setOther(offer); }}>
          Copy structure A into B
        </Button>
        <h3 className="text-base font-semibold text-foreground">Structure B</h3>
        <OfferFieldsForm idPrefix="other" values={other} errors={visibleErrors(other, second)} onChange={edit(setOther)} />
        <div aria-live="polite">
          {comparison ? (
            <CompareTable
              caption="Estimated comparison of two salary structures"
              columns={["A", "B", "B − A"]}
              rows={[
                ...(
                  [
                    ["Fixed CTC", comparison.a.fixedCtc, comparison.b.fixedCtc],
                    ["Variable target", comparison.a.variablePay, comparison.b.variablePay],
                    ["Joining bonus", comparison.a.joiningBonus, comparison.b.joiningBonus],
                    ["Employer PF and gratuity", comparison.ra.employerPf + comparison.ra.gratuity, comparison.rb.employerPf + comparison.rb.gratuity],
                    ["Monthly take-home", comparison.ra.monthlyTakeHome, comparison.rb.monthlyTakeHome],
                    ["Recurring annual cash", comparison.ra.recurringAnnualCash, comparison.rb.recurringAnnualCash],
                    ["First-year cash", comparison.ra.firstYearCash, comparison.rb.firstYearCash],
                  ] as const
                ).map(([label, a, b]) => ({ label, values: [formatInr(a), formatInr(b), formatSignedInr(b - a)] })),
                { label: "Basic share", values: [`${comparison.a.basicSharePercent}%`, `${comparison.b.basicSharePercent}%`, "—"] },
                { label: "Regime", values: [comparison.a.regime, comparison.b.regime, "—"] },
              ]}
            />
          ) : (
            <p className="text-sm text-foreground-secondary">Enter a valid fixed CTC for both structures to compare them.</p>
          )}
        </div>
      </Disclosure>

      <Disclosure title="Bulk calculator (CSV)">
        <BulkOfferCalculator onStart={markStarted} onComplete={completed} />
      </Disclosure>
    </div>
  );
}
