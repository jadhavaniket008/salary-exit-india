"use client";

import { Button, FormField, Input } from "@/components/ui";
import { CheckboxField, Disclosure, MoneyField, SelectField } from "@/components/tools/fields";
import type { SalaryFigureBasis } from "@/lib/financial/job-switch/engine";
import type { CurrentForm, PreviousForm } from "@/lib/financial/job-switch/form";
import { TAX_YEAR_END, TAX_YEAR_MONTHS, TAX_YEAR_START } from "@/lib/financial/job-switch/tax-year";

type Errors = Record<string, string>;

export function DateField({ id, label, value, onChange, error, hint }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
}) {
  return (
    <FormField id={id} label={label} error={error} hint={hint}>
      <Input
        id={id}
        type="date"
        min={TAX_YEAR_START}
        max={TAX_YEAR_END}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </FormField>
  );
}

export function PreviousEmployerFields({ index, value, errors, onChange, onRemove, onOpenMore }: {
  index: number;
  value: PreviousForm;
  errors: Errors;
  onChange: (patch: Partial<PreviousForm>) => void;
  onRemove?: () => void;
  onOpenMore: () => void;
}) {
  const id = (name: string) => `prev-${index}-${name}`;
  return (
    <fieldset className="space-y-4 rounded-xl border border-border bg-surface p-4">
      <legend className="px-1 text-sm font-semibold text-foreground">Previous employer {index + 1}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <DateField id={id("start")} label="Worked from" value={value.start} error={errors[id("start")]}
          hint="Use 1 April 2026 if you joined earlier." onChange={(start) => onChange({ start })} />
        <DateField id={id("end")} label="Last working day" value={value.end} error={errors[id("end")]}
          onChange={(end) => onChange({ end })} />
        <MoneyField id={id("salary")} label="Salary paid this Tax Year" value={value.salary} error={errors[id("salary")]}
          hint="Gross taxable pay, before standard deduction" onChange={(salary) => onChange({ salary })} />
        <MoneyField id={id("tds")} label="TDS it deducted" value={value.tds} error={errors[id("tds")]}
          hint="Include TDS on the settlement" onChange={(tds) => onChange({ tds })} />
      </div>
      <CheckboxField id={id("declared")} label="I have given these figures to my current employer (Form 122)"
        checked={value.declared} onChange={(declared) => onChange({ declared })} />
      <Disclosure title="Settlement, exemptions and how the salary figure is stated" onOpen={onOpenMore}>
        <MoneyField id={id("settlement")} label="Taxable full-and-final amounts" value={value.settlement}
          error={errors[id("settlement")]} hint="Only amounts not already in the salary above; leave out exempt parts"
          onChange={(settlement) => onChange({ settlement })} />
        <MoneyField id={id("exemptions")} label="HRA, LTC and similar exemptions it allowed" value={value.exemptions}
          error={errors[id("exemptions")]} hint="Counted only in the old regime"
          onChange={(exemptions) => onChange({ exemptions })} />
        <SelectField<SalaryFigureBasis>
          id={id("basis")}
          label="The salary figure above is"
          value={value.basis}
          onChange={(basis) => onChange({ basis })}
          hint="If a standard deduction is already taken off, it is added back so it is not counted twice."
          options={[
            { value: "gross", label: "Before any standard deduction" },
            { value: "afterNewStandardDeduction", label: "After ₹75,000 standard deduction" },
            { value: "afterOldStandardDeduction", label: "After ₹50,000 standard deduction" },
          ]}
        />
      </Disclosure>
      {onRemove ? (
        <Button variant="ghost" className="min-h-11" onClick={onRemove}>
          Remove previous employer {index + 1}
        </Button>
      ) : null}
    </fieldset>
  );
}

export function CurrentEmployerFields({ value, errors, onChange, onOpenMore }: {
  value: CurrentForm;
  errors: Errors;
  onChange: (patch: Partial<CurrentForm>) => void;
  onOpenMore: () => void;
}) {
  return (
    <fieldset className="space-y-4 rounded-xl border border-border bg-surface p-4">
      <legend className="px-1 text-sm font-semibold text-foreground">Current employer</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <DateField id="cur-start" label="Joining date" value={value.start} error={errors["cur-start"]}
          onChange={(start) => onChange({ start })} />
        <FormField id="cur-last-paid" label="Last salary month received" error={errors["cur-last-paid"]}>
          <select
            id="cur-last-paid"
            value={value.lastPaid}
            onChange={(e) => onChange({ lastPaid: e.target.value })}
            className="min-h-11 w-full rounded-xl border border-border-strong bg-surface-raised px-3 py-2.5 text-sm text-foreground"
          >
            <option value="none">None yet</option>
            {TAX_YEAR_MONTHS.map((month, i) => (
              <option key={month} value={String(i)}>{month}</option>
            ))}
          </select>
        </FormField>
        <MoneyField id="cur-salary" label="Salary paid so far" value={value.salary} error={errors["cur-salary"]}
          hint="Gross taxable pay, without joining bonus entered below" onChange={(salary) => onChange({ salary })} />
        <MoneyField id="cur-tds" label="TDS deducted so far" value={value.tds} error={errors["cur-tds"]}
          hint="Only what this employer deducted" onChange={(tds) => onChange({ tds })} />
        <MoneyField id="cur-monthly" label="Expected monthly salary from now" value={value.monthly} error={errors["cur-monthly"]}
          hint="Gross taxable, per remaining payslip" onChange={(monthly) => onChange({ monthly })} />
        <MoneyField id="cur-monthly-tds" label="Monthly TDS from now (optional)" value={value.monthlyTds}
          error={errors["cur-monthly-tds"]} hint="Blank: modelled from what you have declared"
          onChange={(monthlyTds) => onChange({ monthlyTds })} />
      </div>
      <Disclosure title="Joining bonus, other pay and exemptions" onOpen={onOpenMore}>
        <MoneyField id="cur-bonus" label="Joining bonus (taxable)" value={value.bonus} error={errors["cur-bonus"]}
          hint="Paid or due this Tax Year" onChange={(bonus) => onChange({ bonus })} />
        <MoneyField id="cur-other-pay" label="Other pay expected before 31 March" value={value.otherPay}
          error={errors["cur-other-pay"]} hint="Performance bonus, arrears and similar"
          onChange={(otherPay) => onChange({ otherPay })} />
        <MoneyField id="cur-exemptions" label="HRA, LTC and similar exemptions expected" value={value.exemptions}
          error={errors["cur-exemptions"]} hint="For the whole time with this employer; old regime only"
          onChange={(exemptions) => onChange({ exemptions })} />
      </Disclosure>
    </fieldset>
  );
}
