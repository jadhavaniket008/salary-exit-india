"use client";

import { useState } from "react";
import { ChoiceGroup, Disclosure, MoneyField, NumberField } from "@/components/tools/fields";
import { Button } from "@/components/ui";
import { PAY_FIELDS, type PayField } from "@/lib/financial/wrapped/engine";
import {
  emptyPayForm,
  EXTRA_LABELS,
  fillMonths,
  PAY_LABELS,
  parseField,
  REGULAR_FIELDS,
  type ExtraField,
  type FormErrors,
  type PayForm,
  type WrappedForm,
} from "@/lib/financial/wrapped/form";
import { MONTH_NAMES, type WrappedYear } from "@/lib/financial/wrapped/years";

type Props = {
  config: WrappedYear;
  form: WrappedForm;
  errors: FormErrors;
  onChange: (form: WrappedForm) => void;
};

function PayFields({ prefix, fields, values, errors, onChange }: {
  prefix: string;
  fields: readonly PayField[];
  values: PayForm;
  errors: FormErrors;
  onChange: (field: PayField, value: string) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => (
        <MoneyField
          key={field}
          id={`wrapped-${prefix}-${field}`}
          label={PAY_LABELS[field]}
          value={values[field]}
          error={errors[`${prefix}.${field}`]}
          onChange={(value) => onChange(field, value)}
        />
      ))}
    </div>
  );
}

function monthStatus(month: PayForm, index: number, errors: FormErrors): string {
  if (PAY_FIELDS.some((f) => errors[`m${index}.${f}`])) return "check";
  if (!PAY_FIELDS.some((f) => month[f].trim() !== "")) return "empty";
  return month.bonusGross.trim() || month.bonusNet.trim() ? "with bonus" : "entered";
}

export function EntryForm({ config, form, errors, onChange }: Props) {
  const [template, setTemplate] = useState<PayForm>(emptyPayForm);
  const [selected, setSelected] = useState(0);
  const [status, setStatus] = useState("");

  const templateErrors: FormErrors = {};
  for (const field of REGULAR_FIELDS) {
    parseField(template[field], `fill.${field}`, PAY_LABELS[field], templateErrors);
  }
  const canFill =
    Object.keys(templateErrors).length === 0 && REGULAR_FIELDS.some((f) => template[f].trim() !== "");

  const extraProps = (field: ExtraField) => ({
    id: `wrapped-${field}`,
    label: EXTRA_LABELS[field],
    value: form[field],
    error: errors[field],
    onChange: (value: string) => onChange({ ...form, [field]: value }),
  });

  const setTemplateField = (field: PayField, value: string) => {
    setStatus("");
    setTemplate({ ...template, [field]: value });
  };

  const setMonthField = (field: PayField, value: string) => {
    onChange({
      ...form,
      months: form.months.map((m, i) => (i === selected ? { ...m, [field]: value } : m)),
    });
  };

  return (
    <div className="space-y-4">
      <ChoiceGroup
        name="wrapped-mode"
        legend="How do you want to enter the year?"
        value={form.mode}
        onChange={(mode) => onChange({ ...form, mode })}
        options={[
          { value: "monthly", label: "Month by month" },
          { value: "annual", label: "Annual totals" },
        ]}
      />
      <p className="text-xs text-foreground-secondary">
        Calendar year {config.year}: January–March is in {config.janToMarTaxPeriod}, April–December in{" "}
        {config.aprToDecTaxPeriod}. Leave anything you do not know blank. It is shown as not entered, never estimated.
      </p>

      {form.mode === "monthly" ? (
        <>
          <section aria-labelledby="wrapped-fill-heading" className="space-y-4 rounded-xl border border-border bg-surface p-4">
            <div>
              <h3 id="wrapped-fill-heading" className="text-base font-semibold text-foreground">
                Fill all months with the same values
              </h3>
              <p className="mt-1 text-xs text-foreground-secondary">
                Start with a usual month. Only the boxes you fill are copied; change the odd months afterwards. Enter 0
                in a month without pay.
              </p>
            </div>
            <PayFields prefix="fill" fields={["gross", "takeHome"]} values={template} errors={templateErrors} onChange={setTemplateField} />
            <Disclosure title="Usual TDS, PF and professional tax (optional)">
              <PayFields
                prefix="fill"
                fields={["tds", "employeePf", "employerPf", "professionalTax"]}
                values={template}
                errors={templateErrors}
                onChange={setTemplateField}
              />
            </Disclosure>
            <Button
              className="min-h-11"
              variant="secondary"
              disabled={!canFill}
              onClick={() => {
                onChange({ ...form, months: fillMonths(form.months, template) });
                setStatus("Copied to all 12 months.");
              }}
            >
              Apply to all 12 months
            </Button>
            <p role="status" className="text-xs text-foreground-secondary">{status}</p>
          </section>

          <section aria-labelledby="wrapped-month-heading" className="space-y-4 rounded-xl border border-border bg-surface p-4">
            <h3 id="wrapped-month-heading" className="text-base font-semibold text-foreground">
              Edit a month (bonuses go here)
            </h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {MONTH_NAMES.map((name, i) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={selected === i}
                  onClick={() => setSelected(i)}
                  className={`min-h-11 rounded-lg border px-2 py-1 text-sm font-medium ${
                    selected === i
                      ? "border-accent-solid bg-accent-solid text-white"
                      : "border-border-strong bg-surface text-foreground"
                  }`}
                >
                  {name}
                  <span className="block text-xs font-normal">{monthStatus(form.months[i], i, errors)}</span>
                </button>
              ))}
            </div>
            <fieldset>
              <legend className="mb-3 text-sm font-semibold text-foreground">
                {MONTH_NAMES[selected]} {config.year}
              </legend>
              <PayFields
                prefix={`m${selected}`}
                fields={PAY_FIELDS}
                values={form.months[selected]}
                errors={errors}
                onChange={setMonthField}
              />
            </fieldset>
          </section>
        </>
      ) : (
        <fieldset className="rounded-xl border border-border bg-surface p-4">
          <legend className="px-1 text-base font-semibold text-foreground">
            Totals for January–December {config.year}
          </legend>
          <PayFields
            prefix="annual"
            fields={PAY_FIELDS}
            values={form.annual}
            errors={errors}
            onChange={(field, value) => onChange({ ...form, annual: { ...form.annual, [field]: value } })}
          />
        </fieldset>
      )}

      <Disclosure title="Expenses, savings and runway (optional)">
        <div className="grid gap-4 sm:grid-cols-2">
          <MoneyField {...extraProps("monthlyExpenses")} />
          <MoneyField {...extraProps("annualSavings")} />
          <MoneyField {...extraProps("liquidSavings")} />
        </div>
        <p className="text-xs text-foreground-secondary">
          Assumption: if you leave savings blank, they are worked out as take-home plus bonus credited, minus monthly
          expenses for each month with take-home entered. Liquid savings means money you could use within a few days.
        </p>
      </Disclosure>

      <Disclosure title="Previous year and working hours (optional)">
        <div className="grid gap-4 sm:grid-cols-2">
          <MoneyField {...extraProps("previousGross")} />
          <MoneyField {...extraProps("previousTakeHome")} />
          <NumberField {...extraProps("hoursPerWeek")} />
          <NumberField {...extraProps("weeksWorked")} />
        </div>
        <p className="text-xs text-foreground-secondary">
          Previous year means January–December {config.year - 1}. For weeks worked, count only the weeks you were paid
          for.
        </p>
      </Disclosure>
    </div>
  );
}
