"use client";

import { useState } from "react";
import { ValidationSummary } from "@/components/calculators/ValidationSummary";
import { DateField } from "@/components/job-switch/EmployerFields";
import { WorksheetActions } from "@/components/salary-updates/WorksheetActions";
import { Disclosure, MoneyField, SelectField } from "@/components/tools/fields";
import { Button, FormField, Input } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { formatInr } from "@/lib/format-inr";
import {
  buildForm122Text,
  EMPTY_FORM122,
  emptyForm122Employer,
  EXAMPLE_FORM122,
  form122Errors,
  form122Total,
  type Form122Draft,
  type Form122Employer,
} from "@/lib/financial/job-switch/form122";

const TOOL = "form-122";

function TextField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <FormField id={id} label={label}>
      <Input id={id} value={value} autoComplete="off" maxLength={120} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

export function Form122Worksheet() {
  const [draft, setDraft] = useState<Form122Draft>(EMPTY_FORM122);
  const [isExample, setIsExample] = useState(false);
  const errors = form122Errors(draft);
  const hasErrors = Object.keys(errors).length > 0;

  const change = (patch: Partial<Form122Draft>) => {
    trackEvent("calculator_started", { tool: TOOL }, { once: true });
    setIsExample(false);
    setDraft((d) => ({ ...d, ...patch }));
  };
  const changeEmployer = (index: number, patch: Partial<Form122Employer>) =>
    change({ employers: draft.employers.map((e, i) => (i === index ? { ...e, ...patch } : e)) });

  return (
    <section aria-labelledby="worksheet-heading" className="space-y-4">
      <div>
        <h2 id="worksheet-heading" className="text-lg font-semibold text-foreground">Fill-in worksheet</h2>
        <p className="mt-1 text-sm text-foreground-secondary">
          This is not the official form. What you type stays in this tab: it is not saved or uploaded. PAN and TAN are left
          blank for you to write on the official form.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className="min-h-11"
          onClick={() => {
            setDraft(EXAMPLE_FORM122);
            setIsExample(true);
            trackEvent("scenario_loaded", { tool: TOOL, scenario_id: "example" });
          }}
        >
          Load example
        </Button>
        <Button
          variant="ghost"
          className="min-h-11"
          onClick={() => {
            setDraft(EMPTY_FORM122);
            setIsExample(false);
          }}
        >
          Reset
        </Button>
      </div>
      {isExample ? <p className="text-sm font-medium text-foreground-secondary">Illustrative example — edit any field.</p> : null}

      {draft.employers.map((employer, i) => {
        const id = (name: string) => `emp-${i}-${name}`;
        return (
          <fieldset key={i} className="space-y-4 rounded-xl border border-border bg-surface p-4">
            <legend className="px-1 text-sm font-semibold text-foreground">Other employer {i + 1}</legend>
            <TextField id={id("name")} label="Employer name (optional)" value={employer.name}
              onChange={(name) => changeEmployer(i, { name })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <DateField id={id("from")} label="Employed from" value={employer.from} error={errors[id("from")]}
                onChange={(from) => changeEmployer(i, { from })} />
              <DateField id={id("to")} label="Employed to" value={employer.to} error={errors[id("to")]}
                onChange={(to) => changeEmployer(i, { to })} />
              <MoneyField id={id("salary")} label="Salary excluding allowances and perquisites" value={employer.salary}
                error={errors[id("salary")]} onChange={(salary) => changeEmployer(i, { salary })} />
              <MoneyField id={id("allowances")} label="Taxable allowances" value={employer.allowances}
                error={errors[id("allowances")]} onChange={(allowances) => changeEmployer(i, { allowances })} />
              <MoneyField id={id("perquisites")} label="Perquisites and taxable PF accretion" value={employer.perquisites}
                error={errors[id("perquisites")]} onChange={(perquisites) => changeEmployer(i, { perquisites })} />
              <MoneyField id={id("tds")} label="Tax deducted" value={employer.tds} error={errors[id("tds")]}
                onChange={(tds) => changeEmployer(i, { tds })} />
              <MoneyField id={id("section123")} label="Section 123 amounts (PF, insurance and similar)" value={employer.section123}
                error={errors[id("section123")]} onChange={(section123) => changeEmployer(i, { section123 })} />
            </div>
            <p className="text-sm text-foreground-secondary">
              Salary, allowances and perquisites total: <span className="font-medium tabular-nums">{formatInr(form122Total(employer))}</span>
            </p>
            {draft.employers.length > 1 ? (
              <Button variant="ghost" className="min-h-11"
                onClick={() => change({ employers: draft.employers.filter((_, j) => j !== i) })}>
                Remove other employer {i + 1}
              </Button>
            ) : null}
          </fieldset>
        );
      })}
      {draft.employers.length < 5 ? (
        <Button variant="secondary" className="min-h-11"
          onClick={() => change({ employers: [...draft.employers, emptyForm122Employer()] })}>
          Add another employer
        </Button>
      ) : null}

      <Disclosure title="Residential status, house property loss, other income, TDS and TCS">
        <SelectField<Form122Draft["residentialStatus"]>
          id="residentialStatus"
          label="Residential status (Part A)"
          value={draft.residentialStatus}
          onChange={(residentialStatus) => change({ residentialStatus })}
          options={[
            { value: "", label: "Leave blank" },
            { value: "Resident", label: "Resident" },
            { value: "Non-resident", label: "Non-resident" },
            { value: "Resident but not ordinarily resident", label: "Resident but not ordinarily resident" },
          ]}
        />
        <MoneyField id="houseLoss" label="Loss from house property" value={draft.houseLoss} error={errors.houseLoss}
          onChange={(houseLoss) => change({ houseLoss })} />
        <TextField id="otherIncomeNature" label="Other income: nature" value={draft.otherIncomeNature}
          onChange={(otherIncomeNature) => change({ otherIncomeNature })} />
        <MoneyField id="otherIncome" label="Other income: amount" value={draft.otherIncome} error={errors.otherIncome}
          onChange={(otherIncome) => change({ otherIncome })} />
        <MoneyField id="otherTds" label="TDS on other income" value={draft.otherTds} error={errors.otherTds}
          onChange={(otherTds) => change({ otherTds })} />
        <MoneyField id="tcs" label="TCS collected from you" value={draft.tcs} error={errors.tcs}
          onChange={(tcs) => change({ tcs })} />
      </Disclosure>

      <ValidationSummary messages={[...new Set(Object.values(errors))]} />
      <WorksheetActions
        text={buildForm122Text(draft)}
        filename="salaryexit-form-122-worksheet.txt"
        tool={TOOL}
        disabled={hasErrors}
      />
    </section>
  );
}
