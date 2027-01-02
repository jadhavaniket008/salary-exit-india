"use client";

import { useState } from "react";
import { Form16Results } from "@/components/form16/Form16Results";
import { CheckboxField, ChoiceGroup, Disclosure, MoneyField, SelectField } from "@/components/tools/fields";
import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import {
  EMPTY_FORM,
  EXAMPLE_JOB_CHANGE,
  EXAMPLE_MISMATCH,
  hasAnyFigure,
  parseReconForm,
  type ReconForm,
} from "@/lib/financial/form16/form";
import {
  CERTIFICATE_INFO,
  reconcile,
  sectionNames,
  type AgeBand,
  type CertificateKind,
} from "@/lib/financial/form16/reconcile";
import type { TaxRegime } from "@/types/salary";

/** Tool slug for analytics. No entered figure is ever sent. */
const TOOL = "form16-reconciliation";

type Group = "certificate" | "payslips" | "previous";

export function Form16Reconciler() {
  const [form, setForm] = useState<ReconForm>(EMPTY_FORM);
  const [isExample, setIsExample] = useState(false);

  const parsed = parseReconForm(form);
  const entered = hasAnyFigure(form);
  const errors = entered ? parsed.errors : {};
  const result = parsed.ok ? reconcile(parsed.input) : null;
  const names = sectionNames(form.kind);
  const is130 = form.kind === "form130";

  const change = (patch: Partial<ReconForm>) => {
    trackEvent("calculator_started", { tool: TOOL }, { once: true });
    setForm((f) => ({ ...f, ...patch }));
  };
  const set = <G extends Group>(group: G, key: keyof ReconForm[G], value: string) => {
    trackEvent("calculator_started", { tool: TOOL }, { once: true });
    setIsExample(false);
    setForm((f) => ({ ...f, [group]: { ...f[group], [key]: value } }));
  };

  const load = (example: ReconForm, scenario: string) => {
    setForm(example);
    setIsExample(true);
    trackEvent("scenario_loaded", { tool: TOOL, scenario_id: scenario });
  };

  function field<G extends Group>(group: G, key: keyof ReconForm[G] & string, label: string, row?: string, hint?: string) {
    return (
      <MoneyField
        id={`${group}-${key}`}
        label={row && is130 ? `${label} (row ${row})` : label}
        hint={hint}
        value={(form[group] as Record<string, string>)[key]}
        error={errors[`${group}.${key}`]}
        onChange={(value) => set(group, key, value)}
      />
    );
  }

  const heading = "text-base font-semibold text-foreground";
  const grid = "grid gap-4 sm:grid-cols-2";

  return (
    <div className="space-y-6">
      <p className="rounded-xl border border-border bg-surface-subtle p-4 text-sm text-foreground-secondary">
        <strong className="text-foreground">Stays in this browser tab.</strong> Nothing you type is uploaded, saved,
        added to the link or sent to analytics. Closing or reloading the page clears it.
      </p>

      <div className="space-y-4">
        <ChoiceGroup<CertificateKind>
          name="certificate-kind"
          legend="Which certificate are you checking?"
          value={form.kind}
          onChange={(kind) => change({ kind })}
          options={[
            { value: "form130", label: "Form 130 · Tax Year 2026–27" },
            { value: "form16", label: "Form 16 · FY 2025–26" },
          ]}
        />
        <p className="text-xs text-foreground-muted">
          Form 16 covers salary up to March 2026. Form 130 replaces it from 1 April 2026 and is due by 15 June 2027.
        </p>
        <ChoiceGroup<TaxRegime>
          name="regime"
          legend="Tax regime shown on the certificate"
          value={form.regime}
          onChange={(regime) => change({ regime })}
          options={[
            { value: "new", label: "New regime" },
            { value: "old", label: "Old regime" },
          ]}
        />
        <SelectField<AgeBand>
          id="age"
          label="Your age during the year (resident individuals only)"
          value={form.age}
          onChange={(age) => change({ age })}
          options={[
            { value: "under60", label: "Under 60" },
            { value: "senior", label: "60 to 79" },
            { value: "superSenior", label: "80 or older" },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="min-h-11" onClick={() => load(EXAMPLE_JOB_CHANGE, "job-change")}>
            Illustrative: changed jobs
          </Button>
          <Button variant="secondary" className="min-h-11" onClick={() => load(EXAMPLE_MISMATCH, "mismatch")}>
            Illustrative: mismatches
          </Button>
          <Button
            variant="ghost"
            className="min-h-11"
            onClick={() => {
              setForm(EMPTY_FORM);
              setIsExample(false);
            }}
          >
            Clear all
          </Button>
        </div>
        {isExample ? (
          <p role="status" className="text-sm font-medium text-foreground-secondary">
            Illustrative example with a fictional employee. Edit any figure, or clear it and enter your own.
          </p>
        ) : null}
      </div>

      <fieldset className="space-y-4">
        <legend className={heading}>1. From your {CERTIFICATE_INFO[form.kind].name}</legend>
        <p className="text-sm text-foreground-secondary">
          Yearly amounts from {is130 ? "Part C (Annexure-I)" : "Part B"}; the TDS total comes from the tax deducted table.
          Leave a box blank if your certificate shows nothing.
        </p>
        <div className={grid}>
          {field("certificate", "grossSalary", "Gross salary, this employer", "1(d)", "Salary, perquisites and profits in lieu")}
          {field("certificate", "exemptHra", "HRA exemption", "2(b)")}
          {field("certificate", "professionalTax", "Professional tax", "4(a)")}
          {field("certificate", "standardDeduction", "Standard deduction", "4(b)")}
          {field("certificate", "salaryIncome", "Income under “Salaries”", "6")}
          {field("certificate", "section123", `${names.pf} deduction`, "10(a)", "PF, life insurance and similar")}
          {field("certificate", "employerNps", "Employer NPS deduction", "10(c)", names.employerNps)}
          {field("certificate", "health", "Health insurance deduction", "10(d)", names.health)}
          {field("certificate", "taxableIncome", "Total taxable income", "12")}
          {field("certificate", "taxPayable", "Tax payable", "17")}
          {field("certificate", "netTaxPayable", "Net tax payable", "21")}
          {field("certificate", "tdsDeducted", "Total TDS deducted by this employer", undefined, is130 ? "Part B total" : "Total in the tax deducted table")}
        </div>
        <Disclosure title="Less common certificate rows">
          <div className={grid}>
            {field("certificate", "previousSalary", "Salary from other employers", "1(e)")}
            {field("certificate", "exemptLta", "Leave travel exemption", "2(a)")}
            {field("certificate", "exemptOther", "Other exempt allowances", "2(c) and 2(e)")}
            {field("certificate", "otherSalaryDeductions", "Gratuity, pension, leave encashment deductions", "4(c) to 4(g)")}
            {field("certificate", "otherIncome", "Other income you declared", "7(a)")}
            {field("certificate", "housePropertyLoss", "House property loss", "7(b)", "Enter as a positive amount")}
            {field("certificate", "ownNps", "Own additional NPS", "10(b)", names.ownNps)}
            {field("certificate", "otherChapterViii", "Other Chapter VIII deductions", "10(e) to 10(k)")}
            {field("certificate", "relief", `Relief for arrears (${names.relief})`, "18")}
            {field("certificate", "declaredTds", "TDS from others you declared", "19", "Includes a previous employer’s TDS")}
            {field("certificate", "declaredTcs", "TCS you declared", "20")}
          </div>
        </Disclosure>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className={heading}>2. From your payslips with this employer</legend>
        <p className="text-sm text-foreground-secondary">
          Add up every payslip of the year, including the final settlement.
        </p>
        <div className={grid}>
          {field("payslips", "gross", "Gross earnings total")}
          {field("payslips", "reimbursements", "Reimbursements inside that total", undefined, "Paid against bills, not salary")}
          {field("payslips", "employeePf", "Employee PF total")}
          {field("payslips", "professionalTax", "Professional tax total")}
          {field("payslips", "employerNps", "Employer NPS total", undefined, "Only if your employer contributes")}
          {field("payslips", "tds", "Income tax (TDS) total")}
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className={heading}>3. Previous employer in the same year</legend>
        <CheckboxField
          id="has-previous"
          label="I had another employer in this tax year"
          checked={form.hasPrevious}
          onChange={(hasPrevious) => change({ hasPrevious })}
        />
        {form.hasPrevious ? (
          <>
            <p className="text-sm text-foreground-secondary">
              Use that employer’s certificate or final payslip. For more than one previous employer, add their totals.
            </p>
            <div className={grid}>
              {field("previous", "gross", "Previous gross salary")}
              {field("previous", "tds", "Previous TDS deducted")}
              {field("previous", "employeePf", "Previous employee PF")}
              {field("previous", "professionalTax", "Previous professional tax")}
              {field("previous", "exemptions", "Previous exempt allowances", undefined, "HRA and leave travel, old regime")}
              {field("previous", "otherSalaryDeductions", "Previous gratuity and leave deductions")}
            </div>
          </>
        ) : null}
      </fieldset>

      {result && parsed.ok ? (
        <Form16Results input={parsed.input} result={result} />
      ) : (
        <p role="status" className="rounded-xl border border-dashed border-border-strong p-4 text-sm text-foreground-secondary">
          {entered
            ? "Fix the highlighted boxes to see the reconciliation."
            : "Enter the gross salary from your certificate, or load an illustrative example, to see the reconciliation."}
        </p>
      )}
    </div>
  );
}
