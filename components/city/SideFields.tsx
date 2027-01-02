"use client";

import { Disclosure, MoneyField, NumberField, SelectField } from "@/components/tools/fields";
import { FormField, Input } from "@/components/ui";
import {
  CITY_OPTIONS,
  EXPENSE_LABELS,
  PRIMARY_EXPENSES,
  WORK_OPTIONS,
  type CityId,
  type FieldErrors,
  type SideForm,
} from "@/lib/financial/relocation/form";
import { EXPENSE_KEYS, type ExpenseKey } from "@/lib/financial/relocation/simulator";

type Props = {
  id: string;
  title: string;
  form: SideForm;
  errors: FieldErrors;
  onChange: (patch: Partial<SideForm>) => void;
  /** Reverse mode destination: there is no offer yet, so no pay figure. */
  destinationOnly?: boolean;
  lockRemote?: boolean;
  onAdvancedOpen: () => void;
};

export function SideFields({ id, title, form, errors, onChange, destinationOnly, lockRemote, onAdvancedOpen }: Props) {
  const setExpense = (key: ExpenseKey, value: string) =>
    onChange({ expenses: { ...form.expenses, [key]: value } });

  const expenseField = (key: ExpenseKey) => (
    <MoneyField
      key={key}
      id={`${id}-${key}`}
      label={`${EXPENSE_LABELS[key]} (monthly)`}
      value={form.expenses[key]}
      error={errors[key]}
      hint={key === "officeMeals" && (lockRemote || form.work === "remote") ? "Leave blank if you have none while remote" : undefined}
      onChange={(value) => setExpense(key, value)}
    />
  );

  const work = lockRemote ? "remote" : form.work;
  const regimeFields = (
    <>
      <SelectField
        id={`${id}-regime`}
        label="Tax regime"
        value={form.regime}
        onChange={(regime) => onChange({ regime })}
        options={[
          { value: "new", label: "New regime" },
          { value: "old", label: "Old regime" },
        ]}
        hint={form.regime === "old" ? "Only the standard deduction and employee PF are deducted here" : undefined}
      />
      <MoneyField
        id={`${id}-professionalTax`}
        label="Professional tax per year (optional)"
        value={form.professionalTax}
        error={errors.professionalTax}
        hint="Blank uses a ₹2,500 placeholder; enter 0 if none"
        onChange={(professionalTax) => onChange({ professionalTax })}
      />
    </>
  );

  return (
    <fieldset className="min-w-0 space-y-4 rounded-xl border border-border bg-surface p-4">
      <legend className="px-1 text-sm font-semibold text-foreground">{title}</legend>

      <SelectField<CityId>
        id={`${id}-city`}
        label="City (label only)"
        value={form.city}
        onChange={(city) => onChange({ city })}
        options={CITY_OPTIONS}
        hint="Choosing a city does not fill in any costs"
      />
      {form.city === "custom" ? (
        <FormField id={`${id}-customName`} label="Place name (optional)">
          <Input id={`${id}-customName`} value={form.customName} maxLength={40} autoComplete="off" onChange={(e) => onChange({ customName: e.target.value })} />
        </FormField>
      ) : null}

      {destinationOnly ? (
        <NumberField
          id={`${id}-variableShare`}
          label="Variable share of CTC, % (optional)"
          value={form.variableShare}
          error={errors.variableShare}
          hint="The required CTC counts fixed pay only toward take-home"
          onChange={(variableShare) => onChange({ variableShare })}
        />
      ) : (
        <MoneyField
          id={`${id}-amount`}
          label={form.basis === "ctc" ? "Annual CTC" : "Annual fixed gross"}
          value={form.amount}
          error={errors.amount}
          onChange={(amount) => onChange({ amount })}
        />
      )}

      {lockRemote ? (
        <p className="text-sm text-foreground-secondary">Work arrangement: remote, with no office commute.</p>
      ) : (
        <SelectField
          id={`${id}-work`}
          label="Work arrangement"
          value={form.work}
          onChange={(value) => onChange({ work: value })}
          options={WORK_OPTIONS}
        />
      )}
      {work === "custom" ? (
        <NumberField id={`${id}-officeDays`} label="Office days per week (0 to 7)" value={form.officeDays} error={errors.officeDays} onChange={(officeDays) => onChange({ officeDays })} />
      ) : null}
      {work !== "remote" ? (
        <MoneyField id={`${id}-commutePerDay`} label="Commute cost per office day" value={form.commutePerDay} error={errors.commutePerDay} hint="Both ways" onChange={(commutePerDay) => onChange({ commutePerDay })} />
      ) : null}

      {PRIMARY_EXPENSES.map(expenseField)}

      <Disclosure title="More monthly costs" onOpen={onAdvancedOpen}>
        {EXPENSE_KEYS.filter((key) => !PRIMARY_EXPENSES.includes(key)).map(expenseField)}
      </Disclosure>

      <Disclosure title={destinationOnly ? "Tax details" : "Pay details"} onOpen={onAdvancedOpen}>
        {destinationOnly ? (
          regimeFields
        ) : (
          <>
            <SelectField
              id={`${id}-basis`}
              label="The pay figure above is"
              value={form.basis}
              onChange={(basis) => onChange({ basis })}
              options={[
                { value: "ctc", label: "CTC (variable included)" },
                { value: "fixedGross", label: "Fixed gross (variable extra)" },
              ]}
            />
            <MoneyField id={`${id}-variableTarget`} label="Variable target per year (optional)" value={form.variableTarget} error={errors.variableTarget} onChange={(variableTarget) => onChange({ variableTarget })} />
            <NumberField id={`${id}-payoutPercent`} label="Expected variable payout, %" value={form.payoutPercent} error={errors.payoutPercent} hint="Variable pay is not guaranteed" onChange={(payoutPercent) => onChange({ payoutPercent })} />
            {regimeFields}
            <MoneyField id={`${id}-takeHomeOverride`} label="Actual monthly take-home (optional)" value={form.takeHomeOverride} error={errors.takeHomeOverride} hint="Replaces the estimate for fixed pay" onChange={(takeHomeOverride) => onChange({ takeHomeOverride })} />
            <NumberField id={`${id}-raisePercent`} label="Annual raise for the 3-year view, % (optional)" value={form.raisePercent} error={errors.raisePercent} hint="Blank means no raises" onChange={(raisePercent) => onChange({ raisePercent })} />
          </>
        )}
      </Disclosure>
    </fieldset>
  );
}
