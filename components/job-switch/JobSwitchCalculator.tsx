"use client";

import { useEffect, useState } from "react";
import { ValidationSummary } from "@/components/calculators/ValidationSummary";
import { CurrentEmployerFields, PreviousEmployerFields } from "@/components/job-switch/EmployerFields";
import { JobSwitchResults } from "@/components/job-switch/JobSwitchResults";
import { CheckboxField, ChoiceGroup, Disclosure, MoneyField, SelectField } from "@/components/tools/fields";
import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import {
  computeJobSwitch,
  UNSUPPORTED_INCOME,
  type Residency,
} from "@/lib/financial/job-switch/engine";
import {
  EMPTY_FORM,
  emptyPrevious,
  EXAMPLE_FORM,
  hasPayEntered,
  MAX_PREVIOUS_EMPLOYERS,
  parseJobSwitchForm,
  type CurrentForm,
  type JobSwitchForm,
  type PreviousForm,
} from "@/lib/financial/job-switch/form";
import type { TaxRegime } from "@/types/salary";

const TOOL = "job-switch-tax";

export function JobSwitchCalculator() {
  const [form, setForm] = useState<JobSwitchForm>(EMPTY_FORM);
  const [isExample, setIsExample] = useState(false);

  const parsed = parseJobSwitchForm(form);
  const outcome = parsed.ok ? computeJobSwitch(parsed.input) : null;
  const errors: Record<string, string> = {};
  if (!parsed.ok) {
    Object.assign(errors, parsed.errors);
  } else if (outcome && !outcome.ok) {
    for (const issue of outcome.issues) errors[issue.field] ??= issue.message;
  }
  const entered = hasPayEntered(form);
  const complete = entered && !isExample && outcome?.ok === true;

  useEffect(() => {
    if (complete) trackEvent("calculator_use", { tool: TOOL }, { once: true });
  }, [complete]);

  const change = (patch: Partial<JobSwitchForm>) => {
    trackEvent("calculator_started", { tool: TOOL }, { once: true });
    setIsExample(false);
    setForm((f) => ({ ...f, ...patch }));
  };
  const changePrevious = (index: number, patch: Partial<PreviousForm>) =>
    change({ previous: form.previous.map((p, i) => (i === index ? { ...p, ...patch } : p)) });
  const changeCurrent = (patch: Partial<CurrentForm>) => change({ current: { ...form.current, ...patch } });
  const openMore = () => trackEvent("advanced_mode_open", { tool: TOOL }, { once: true });

  return (
    <div className="space-y-6">
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()} noValidate>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            className="min-h-11"
            onClick={() => {
              setForm(EXAMPLE_FORM);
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
              setForm(EMPTY_FORM);
              setIsExample(false);
            }}
          >
            Reset
          </Button>
        </div>
        {isExample ? (
          <p className="text-sm font-medium text-foreground-secondary">Illustrative example — edit any figure.</p>
        ) : null}

        <ChoiceGroup<TaxRegime>
          name="regime"
          legend="Tax regime for this year"
          value={form.regime}
          onChange={(regime) => change({ regime })}
          options={[
            { value: "new", label: "New regime" },
            { value: "old", label: "Old regime" },
          ]}
        />

        {form.previous.map((p, i) => (
          <PreviousEmployerFields
            key={i}
            index={i}
            value={p}
            errors={errors}
            onChange={(patch) => changePrevious(i, patch)}
            onRemove={form.previous.length > 1 ? () => change({ previous: form.previous.filter((_, j) => j !== i) }) : undefined}
            onOpenMore={openMore}
          />
        ))}
        {form.previous.length < MAX_PREVIOUS_EMPLOYERS ? (
          <Button
            variant="secondary"
            className="min-h-11"
            onClick={() => change({ previous: [...form.previous, emptyPrevious()] })}
          >
            Add another previous employer
          </Button>
        ) : null}

        <CurrentEmployerFields value={form.current} errors={errors} onChange={changeCurrent} onOpenMore={openMore} />

        <Disclosure title="Other income, deductions and your situation" onOpen={openMore}>
          <SelectField<Residency>
            id="residency"
            label="Age and residency"
            value={form.residency}
            onChange={(residency) => change({ residency })}
            options={[
              { value: "under60", label: "Resident, under 60" },
              { value: "senior", label: "Resident, 60 to 79" },
              { value: "superSenior", label: "Resident, 80 or older" },
              { value: "nonResident", label: "Non-resident" },
            ]}
          />
          {errors.residency ? <p role="alert" className="text-xs text-negative">{errors.residency}</p> : null}
          <MoneyField id="otherIncome" label="Other income taxed at slab rates" value={form.otherIncome}
            error={errors.otherIncome} hint="Savings or deposit interest and similar" onChange={(otherIncome) => change({ otherIncome })} />
          <MoneyField id="otherTds" label="TDS or TCS on non-salary items" value={form.otherTds} error={errors.otherTds}
            onChange={(otherTds) => change({ otherTds })} />
          <CheckboxField id="otherDeclared" label="I have declared this other income and TDS to my employer"
            checked={form.otherDeclared} onChange={(otherDeclared) => change({ otherDeclared })} />

          <fieldset>
            <legend className="text-sm font-medium text-foreground">I also have (not calculated here)</legend>
            {UNSUPPORTED_INCOME.map((u) => (
              <CheckboxField
                key={u.id}
                id={`unsupported-${u.id}`}
                label={u.label}
                checked={form.unsupported.includes(u.id)}
                onChange={(checked) =>
                  change({ unsupported: checked ? [...form.unsupported, u.id] : form.unsupported.filter((x) => x !== u.id) })
                }
              />
            ))}
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-medium text-foreground">Old-regime deductions for the whole year</legend>
            <p className="text-xs text-foreground-muted">Ignored in the new regime calculation.</p>
            <MoneyField id="section123" label="Section 123 (earlier 80C), including your PF" value={form.section123}
              error={errors.section123} hint="Capped at ₹1,50,000" onChange={(section123) => change({ section123 })} />
            <MoneyField id="professionalTax" label="Professional tax paid" value={form.professionalTax}
              error={errors.professionalTax} onChange={(professionalTax) => change({ professionalTax })} />
            <MoneyField id="homeLoanInterest" label="Interest on self-occupied home loan" value={form.homeLoanInterest}
              error={errors.homeLoanInterest} hint="Capped at ₹2,00,000; enter at most ₹30,000 if you do not meet its conditions"
              onChange={(homeLoanInterest) => change({ homeLoanInterest })} />
            <MoneyField id="ownNps" label="Your own NPS, section 124(3)" value={form.ownNps} error={errors.ownNps}
              hint="Capped at ₹50,000" onChange={(ownNps) => change({ ownNps })} />
            <MoneyField id="otherDeductions" label="Other eligible deductions" value={form.otherDeductions}
              error={errors.otherDeductions} hint="Health insurance and others, already within their limits"
              onChange={(otherDeductions) => change({ otherDeductions })} />
          </fieldset>
        </Disclosure>
      </form>

      <ValidationSummary messages={[...new Set(Object.values(errors))]} />

      {!entered ? (
        <p className="rounded-xl border border-border bg-surface-subtle p-4 text-sm text-foreground-secondary">
          Enter salary and TDS from both employers to see whether tax may be short, or load the example.
        </p>
      ) : parsed.ok && outcome?.ok ? (
        <JobSwitchResults input={parsed.input} result={outcome.result} />
      ) : null}
    </div>
  );
}
