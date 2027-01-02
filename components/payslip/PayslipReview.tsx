"use client";

import { useState } from "react";
import { Button, Card } from "@/components/ui";
import { formatInr } from "@/lib/format-inr";
import { unconfirmedFields } from "@/lib/financial/payslip/confidence";
import { readPayslipForm, type PayslipForm } from "@/lib/financial/payslip/form";
import type { ParsedPayslip } from "@/lib/financial/payslip/parse";
import { getPayslipField, PAYSLIP_FIELD_IDS, type ConfidenceLevel, type PayslipFieldId } from "@/lib/financial/payslip/types";

export type PayslipReviewData = Omit<ParsedPayslip, "values">;

const BADGE: Record<ConfidenceLevel, { text: string; color: string }> = {
  high: { text: "High confidence", color: "text-positive" },
  medium: { text: "Please check", color: "text-warning" },
  low: { text: "Low confidence", color: "text-negative" },
};

const USUAL_FIELDS: PayslipFieldId[] = [
  "basic",
  "hra",
  "specialAllowance",
  "employeePf",
  "professionalTax",
  "incomeTax",
  "grossPay",
  "netPay",
];

const SOURCE_NOTE = {
  text: "Read from your text.",
  pdf: "Read from the PDF’s text.",
  ocr: "Read from a scan by OCR. Compare every figure with the payslip: digits can be wrong.",
} as const;

/** Extracted values with their confidence. Nothing is calculated until the user confirms. */
export function PayslipReview({
  review,
  form,
  confirmed,
  needsReview,
  onToggle,
  onConfirm,
}: {
  review: PayslipReviewData;
  form: PayslipForm;
  confirmed: PayslipFieldId[];
  needsReview: boolean;
  onToggle: (field: PayslipFieldId) => void;
  onConfirm: () => void;
}) {
  const [asked, setAsked] = useState(false);
  const found = PAYSLIP_FIELD_IDS.filter((field) => review.fields[field]);
  const { values } = readPayslipForm(form);
  const pending = unconfirmedFields(review.fields, confirmed);
  const missing = found.length > 0 ? USUAL_FIELDS.filter((field) => !review.fields[field]) : [];
  const masked = Object.entries(review.masked).map(([kind, count]) => `${kind} (${count})`);

  const confirm = () => {
    if (pending.length === 0) {
      onConfirm();
      return;
    }
    setAsked(true);
    document.getElementById(`payslip-confirm-${pending[0]}`)?.focus();
  };

  return (
    <Card variant="subtle" className="space-y-3 p-4">
      <h3 className="text-sm font-semibold text-foreground" role="status">
        {found.length === 0 ? "No payslip lines were recognised" : "Check what was read before analysing"}
      </h3>
      {found.length > 0 ? (
        <>
          <p className="text-xs text-foreground-muted">{SOURCE_NOTE[review.source]} Correct any value in the boxes below.</p>
          <ul className="divide-y divide-border text-sm">
            {found.map((field) => {
              const { level, reasons } = review.fields[field]!;
              const labels = [...new Set(review.matches.filter((m) => m.field === field).map((m) => `“${m.label}”`))];
              return (
                <li key={field} data-field={field} data-confidence={level} className="space-y-1 py-2">
                  <p className="flex flex-wrap justify-between gap-x-3 text-foreground">
                    <span>{getPayslipField(field).label}</span>
                    <span className="tabular-nums" data-testid="payslip-read-value">
                      {values[field] === undefined ? "Empty" : formatInr(values[field], { decimals: true })}
                    </span>
                  </p>
                  <p className="text-xs text-foreground-muted">
                    <span className={`font-medium ${BADGE[level].color}`}>{BADGE[level].text}</span>
                    {" · from "}
                    <span className="break-words">{labels.join(", ")}</span>
                    {reasons.length > 0 ? ` · ${reasons.join(" ")}` : ""}
                  </p>
                  {level === "low" && needsReview ? (
                    <label className="flex min-h-11 items-center gap-2 text-foreground">
                      <input
                        id={`payslip-confirm-${field}`}
                        type="checkbox"
                        className="h-5 w-5"
                        checked={confirmed.includes(field)}
                        onChange={() => onToggle(field)}
                      />
                      I checked {getPayslipField(field).label} against my payslip
                    </label>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="text-sm text-foreground-secondary">
          Nothing was changed. Type the values below, or paste text where each label and amount share a line.
        </p>
      )}
      {missing.length > 0 ? (
        <p className="text-sm text-foreground-secondary">
          Not read: {missing.map((field) => getPayslipField(field).label).join(", ")}. Add any your payslip shows.
        </p>
      ) : null}
      {review.warnings.length > 0 ? (
        <ul className="list-inside list-disc space-y-1 text-sm text-warning">
          {review.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}
      {review.unmatched.length > 0 ? (
        <div className="text-xs text-foreground-muted">
          <p className="font-medium">Lines not understood (add them by hand if they matter):</p>
          <ul className="mt-1 space-y-0.5 font-mono">
            {review.unmatched.map((line, i) => (
              <li key={i} className="break-all">{line}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {masked.length > 0 ? (
        <p className="text-xs text-foreground-muted">Personal identifiers hidden: {masked.join(", ")}.</p>
      ) : null}
      {needsReview ? (
        <>
          {asked && pending.length > 0 ? (
            <p role="alert" className="text-sm text-negative">
              Tick or correct these low-confidence values first:{" "}
              {pending.map((field) => getPayslipField(field).label).join(", ")}.
            </p>
          ) : null}
          <Button className="min-h-11" onClick={confirm}>
            Values are correct — analyse
          </Button>
        </>
      ) : null}
    </Card>
  );
}
