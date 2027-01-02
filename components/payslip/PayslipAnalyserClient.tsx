"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ValidationSummary } from "@/components/calculators/ValidationSummary";
import { CheckboxField, ChoiceGroup, MoneyField, SelectField } from "@/components/tools/fields";
import { Button, Card } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import {
  analysePayslip,
  comparePayslips,
  hasPayslipAmounts,
  type PayPeriod,
} from "@/lib/financial/payslip/analyse";
import {
  EXAMPLE_CURRENT_PAYSLIP,
  EXAMPLE_PREVIOUS_PAYSLIP,
  readPayslipForm,
  toPayslipForm,
  type PayslipForm,
} from "@/lib/financial/payslip/form";
import type { ParsedPayslip } from "@/lib/financial/payslip/parse";
import { getPayslipField, type PayslipFieldId, type PayslipValues } from "@/lib/financial/payslip/types";
import { ROUTES } from "@/lib/routes";
import { PayslipImport } from "./PayslipImport";
import { PayslipComparison, PayslipResults } from "./PayslipResults";
import { PayslipReview, type PayslipReviewData } from "./PayslipReview";

const TOOL = { tool: "payslipAnalyser" };

const PERIODS: readonly { value: PayPeriod; label: string }[] = [
  { value: "from-oct-2026", label: "October 2026 or later" },
  { value: "sep-2026", label: "September 2026" },
  { value: "until-aug-2026", label: "August 2026 or earlier" },
];

const CORE_GROUPS: { legend: string; fields: PayslipFieldId[] }[] = [
  { legend: "Earnings", fields: ["basic", "hra", "specialAllowance"] },
  { legend: "Deductions", fields: ["employeePf", "professionalTax", "incomeTax"] },
  { legend: "Totals", fields: ["grossPay", "netPay", "bankCredit"] },
];

const MORE_FIELDS: PayslipFieldId[] = [
  "da",
  "otherAllowances",
  "reimbursements",
  "bonus",
  "arrears",
  "lossOfPay",
  "otherDeductions",
  "employerPf",
];

type SlotId = "current" | "previous";
type Method = "manual" | "paste" | "upload";

type Slot = {
  form: PayslipForm;
  period: PayPeriod;
  employerPfListed: boolean;
  review: PayslipReviewData | null;
  /** Set after parsing until the user confirms the extracted values. */
  needsReview: boolean;
  /** Low-confidence fields the user has edited or ticked. */
  confirmed: PayslipFieldId[];
  /** Counts reads, so the review panel starts fresh for each one. */
  version: number;
};

const emptySlot = (values: PayslipValues = {}): Slot => ({
  form: toPayslipForm(values),
  period: "from-oct-2026",
  employerPfListed: false,
  review: null,
  needsReview: false,
  confirmed: [],
  version: 0,
});

function evaluate(slot: Slot) {
  const { values, errors } = readPayslipForm(slot.form);
  const ready = !slot.needsReview && Object.keys(errors).length === 0 && hasPayslipAmounts(values);
  return { values, errors, ready };
}

export function PayslipAnalyserClient() {
  const [slots, setSlots] = useState<Record<SlotId, Slot>>({ current: emptySlot(), previous: emptySlot() });
  const [comparing, setComparing] = useState(false);
  const [editing, setEditing] = useState<SlotId>("current");
  const [method, setMethod] = useState<Method>("manual");
  const [moreOpen, setMoreOpen] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [notice, setNotice] = useState("");

  const slotId: SlotId = comparing ? editing : "current";
  const slot = slots[slotId];
  const active = evaluate(slot);
  const current = evaluate(slots.current);
  const previous = evaluate(slots.previous);
  const analysis = current.ready
    ? analysePayslip(current.values, {
        period: slots.current.period,
        employerPfListedAsDeduction: slots.current.employerPfListed,
      })
    : null;
  const rows = comparing && current.ready && previous.ready ? comparePayslips(previous.values, current.values) : null;

  const hasResult = analysis !== null;
  const hasComparison = rows !== null;
  useEffect(() => {
    if (hasResult) trackEvent("calculator_use", TOOL, { once: true });
  }, [hasResult]);
  useEffect(() => {
    if (hasComparison) trackEvent("scenario_compared", TOOL, { once: true });
  }, [hasComparison]);

  const started = () => trackEvent("calculator_started", TOOL, { once: true });
  const update = (id: SlotId, patch: (slot: Slot) => Slot) => setSlots((all) => ({ ...all, [id]: patch(all[id]) }));
  const setField = (field: PayslipFieldId, value: string) => {
    started();
    update(slotId, (s) => ({
      ...s,
      form: { ...s.form, [field]: value },
      confirmed: s.confirmed.includes(field) ? s.confirmed : [...s.confirmed, field],
    }));
  };

  const applyParsed = (id: SlotId, parsed: ParsedPayslip) => {
    started();
    const { values, ...review } = parsed;
    const found = parsed.matches.length > 0;
    update(id, (s) => {
      // A read that finds nothing must not release values still waiting to be confirmed.
      if (!found) return s.needsReview ? s : { ...s, review, version: s.version + 1 };
      return {
        ...s,
        form: toPayslipForm(values),
        employerPfListed: false,
        review,
        needsReview: true,
        confirmed: [],
        version: s.version + 1,
      };
    });
    if (!found) setNotice(parsed.warnings[0] ?? "No payslip lines were recognised. Nothing was changed.");
    else setNotice("");
    if (MORE_FIELDS.some((f) => values[f] !== undefined)) setMoreOpen(true);
  };

  const loadExample = () => {
    trackEvent("scenario_loaded", TOOL);
    setSlots({ current: emptySlot(EXAMPLE_CURRENT_PAYSLIP), previous: emptySlot(EXAMPLE_PREVIOUS_PAYSLIP) });
    setComparing(true);
    setEditing("current");
    setMethod("manual");
    setMoreOpen(true);
    setNotice("");
    setResetKey((k) => k + 1);
  };

  const clearAll = () => {
    setSlots({ current: emptySlot(), previous: emptySlot() });
    setComparing(false);
    setEditing("current");
    setMethod("manual");
    setMoreOpen(false);
    setNotice("");
    setResetKey((k) => k + 1);
  };

  const field = (id: PayslipFieldId) => (
    <MoneyField
      key={id}
      id={`payslip-${slotId}-${id}`}
      label={getPayslipField(id).label}
      value={slot.form[id]}
      error={active.errors[id]}
      onChange={(value) => setField(id, value)}
    />
  );
  const moreHasError = MORE_FIELDS.some((f) => active.errors[f]);

  return (
    <div className="space-y-6">
      <Card className="space-y-5 p-5">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="min-h-11" onClick={loadExample}>
            Load example
          </Button>
          <Button variant="ghost" className="min-h-11" onClick={clearAll}>
            Clear all data
          </Button>
        </div>
        <p className="text-xs text-foreground-muted">
          Monthly amounts in rupees. Values stay on this page: they are not saved, uploaded or sent to analytics.
          “Clear all data” also drops any open file and stops the PDF and OCR readers. The example is illustrative, not a
          real payslip.
        </p>

        <CheckboxField
          id="payslip-compare"
          label="Compare with an earlier payslip"
          checked={comparing}
          onChange={(checked) => {
            setComparing(checked);
            setEditing(checked ? "previous" : "current");
          }}
        />
        {comparing ? (
          <ChoiceGroup<SlotId>
            name="payslip-slot"
            legend="Which payslip are you entering?"
            value={editing}
            onChange={setEditing}
            options={[
              { value: "current", label: "This payslip" },
              { value: "previous", label: "Earlier payslip" },
            ]}
          />
        ) : null}

        <ChoiceGroup<Method>
          name="payslip-method"
          legend="How do you want to add it?"
          value={method}
          onChange={setMethod}
          options={[
            { value: "manual", label: "Type values" },
            { value: "paste", label: "Paste text" },
            { value: "upload", label: "Upload PDF or file" },
          ]}
        />
        {method === "manual" ? null : (
          <PayslipImport
            key={`${resetKey}-${slotId}-${method}`}
            method={method}
            onParsed={(parsed) => applyParsed(slotId, parsed)}
          />
        )}

        {notice ? (
          <p role="alert" className="text-sm text-warning">
            {notice}
          </p>
        ) : null}

        {slot.review ? (
          <PayslipReview
            key={`${resetKey}-${slotId}-${slot.version}`}
            review={slot.review}
            form={slot.form}
            confirmed={slot.confirmed}
            needsReview={slot.needsReview}
            onToggle={(id) =>
              update(slotId, (s) => ({
                ...s,
                confirmed: s.confirmed.includes(id) ? s.confirmed.filter((f) => f !== id) : [...s.confirmed, id],
              }))
            }
            onConfirm={() => update(slotId, (s) => ({ ...s, needsReview: false }))}
          />
        ) : null}

        {CORE_GROUPS.map((group) => (
          <fieldset key={group.legend}>
            <legend className="mb-3 text-sm font-semibold text-foreground">{group.legend}</legend>
            <div className="grid gap-4 sm:grid-cols-2">{group.fields.map(field)}</div>
          </fieldset>
        ))}

        <SelectField<PayPeriod>
          id={`payslip-${slotId}-period`}
          label="Pay month"
          value={slot.period}
          onChange={(period) => update(slotId, (s) => ({ ...s, period }))}
          options={PERIODS}
          hint="Sets the EPF wage ceiling used in the PF check."
        />

        <details
          className="rounded-xl border border-border bg-surface"
          open={moreOpen || moreHasError}
          onToggle={(e) => {
            const open = e.currentTarget.open;
            if (open && !moreOpen) trackEvent("advanced_mode_open", TOOL, { once: true });
            setMoreOpen(open);
          }}
        >
          <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold text-foreground">
            More earnings and deductions
          </summary>
          <div className="space-y-4 border-t border-border p-4">
            <div className="grid gap-4 sm:grid-cols-2">{MORE_FIELDS.map(field)}</div>
            <CheckboxField
              id={`payslip-${slotId}-employer-pf-listed`}
              label="My payslip lists employer PF under deductions"
              checked={slot.employerPfListed}
              onChange={(employerPfListed) => update(slotId, (s) => ({ ...s, employerPfListed }))}
            />
          </div>
        </details>

        <ValidationSummary messages={Object.values(active.errors)} />
      </Card>

      {analysis ? (
        <PayslipResults analysis={analysis} />
      ) : (
        <p role="status" className="rounded-xl border border-border bg-surface p-4 text-sm text-foreground-secondary">
          {slots.current.needsReview
            ? "Confirm the values read from your payslip to see the analysis."
            : "Enter your payslip amounts to see the reconciliation."}
        </p>
      )}

      {rows ? (
        <PayslipComparison rows={rows} />
      ) : comparing && analysis ? (
        <p role="status" className="text-sm text-foreground-secondary">
          {slots.previous.needsReview
            ? "Confirm the earlier payslip’s values to see the changes."
            : "Add the earlier payslip to see what changed."}
        </p>
      ) : null}

      <p className="text-sm text-foreground-secondary">
        This analyser is free. You can also preview{" "}
        <Link href={ROUTES.salaryReports} className="underline underline-offset-2">
          sample detailed reports
        </Link>{" "}
        built from fictional data.
      </p>
    </div>
  );
}
