"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui";
import { ValidationSummary } from "@/components/calculators";
import { Disclosure, MoneyField, NumberField, SelectField } from "@/components/tools/fields";
import { trackEvent } from "@/lib/analytics/events";
import { runResignationPlan } from "@/lib/financial/resignation/engine";
import {
  EMPTY_FORM,
  EXAMPLE_FORM,
  hasMinimumInputs,
  parseResignationForm,
  type ResignationField,
  type ResignationForm,
} from "@/lib/financial/resignation/form";
import { addMonths, monthKeyFromDate, monthLabel } from "@/lib/financial/resignation/months";
import { ExitEstimators } from "./ExitEstimators";
import { ResignationResults } from "./ResignationResults";

const TOOL = "resignation";

const subscribeNever = () => () => {};
const readClientMonth = () => monthKeyFromDate(new Date());
/** The month is unknown during server rendering, which keeps hydration consistent. */
const readServerMonth = () => "";

const advancedOpened = () => trackEvent("advanced_mode_open", { tool: TOOL }, { once: true });

export function ResignationSimulator() {
  const [form, setForm] = useState<ResignationForm>(EMPTY_FORM);
  const [startChoice, setStartChoice] = useState("");
  const [resetCount, setResetCount] = useState(0);
  const clientMonth = useSyncExternalStore(subscribeNever, readClientMonth, readServerMonth);
  const startMonth = startChoice || clientMonth || null;

  const parsed = parseResignationForm(form);
  const errors = parsed.ok ? {} : parsed.errors;
  const ready = parsed.ok && hasMinimumInputs(form);
  const plan = ready ? runResignationPlan(parsed.input) : null;
  const illustrative = (Object.keys(EXAMPLE_FORM) as ResignationField[]).every((key) => form[key] === EXAMPLE_FORM[key]);

  useEffect(() => {
    if (ready) trackEvent("calculator_use", { tool: TOOL }, { once: true });
  }, [ready]);

  const update = (field: ResignationField, value: string) => {
    trackEvent("calculator_started", { tool: TOOL }, { once: true });
    setForm((current) => ({ ...current, [field]: value }));
  };

  const loadExample = () => {
    setForm(EXAMPLE_FORM);
    trackEvent("scenario_loaded", { tool: TOOL, scenario_id: "example" });
  };

  const reset = () => {
    setForm(EMPTY_FORM);
    setStartChoice("");
    setResetCount((count) => count + 1);
  };

  const fieldProps = (field: ResignationField, label: string, hint?: string) => ({
    id: `resignation-${field}`,
    label,
    hint,
    value: form[field],
    error: errors[field],
    onChange: (value: string) => update(field, value),
  });

  const monthOptions = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      value: String(index + 1),
      label: startMonth ? `${monthLabel(startMonth, index + 1)} (month ${index + 1})` : `Month ${index + 1}`,
    }));

  const startOptions = clientMonth
    ? Array.from({ length: 25 }, (_, index) => {
        const key = addMonths(clientMonth, index) ?? clientMonth;
        return { value: key, label: monthLabel(key, 1) };
      })
    : [{ value: "", label: "This month" }];

  return (
    <div className="space-y-8">
      <form className="space-y-4" onSubmit={(event) => event.preventDefault()} noValidate>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="min-h-11" onClick={loadExample}>
            Load example
          </Button>
          <Button variant="ghost" className="min-h-11" onClick={reset}>
            Reset
          </Button>
        </div>
        <p className="text-xs text-foreground-muted">
          Your figures stay in this browser tab. They are not saved or sent anywhere.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            id="resignation-start-month"
            label="Start month (when you would stop being paid)"
            value={startChoice || clientMonth}
            onChange={setStartChoice}
            options={startOptions}
          />
          <NumberField {...fieldProps("breakMonths", "Career-break months you want", "1 to 120")} />
          <MoneyField {...fieldProps("liquidSavings", "Liquid savings", "Money you can use now; exclude PF and locked deposits")} />
          <MoneyField {...fieldProps("emergencyReserve", "Emergency reserve to keep (optional)", "Never spent in the runway")} />
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold text-foreground">Monthly expenses</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyField {...fieldProps("rent", "Rent")} />
            <MoneyField {...fieldProps("emi", "EMIs")} />
            <MoneyField {...fieldProps("household", "Household and groceries")} />
            <MoneyField {...fieldProps("otherMonthly", "Other monthly spending")} />
          </div>
        </fieldset>

        <Disclosure title="More monthly expenses" onOpen={advancedOpened}>
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyField {...fieldProps("childcare", "Childcare and school")} />
            <MoneyField {...fieldProps("insurance", "Insurance (monthly share)", "Include health cover you lose with the job")} />
            <MoneyField {...fieldProps("medical", "Medical")} />
          </div>
        </Disclosure>

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold text-foreground">Final settlement (not yet certain)</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyField
              {...fieldProps(
                "expectedFinalSettlement",
                "Expected final settlement (optional)",
                "After tax and recoveries. Do not repeat items you enter separately below"
              )}
            />
            <SelectField
              id="resignation-settlementMonth"
              label="Month you expect to receive it"
              value={form.settlementMonth}
              onChange={(value) => update("settlementMonth", value)}
              options={monthOptions(36)}
              hint="Also applies to salary, leave and gratuity below"
            />
          </div>
        </fieldset>

        <Disclosure title="Salary due, leave encashment, gratuity and receivables" onOpen={advancedOpened}>
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyField {...fieldProps("outstandingSalary", "Outstanding salary", "Treated as uncertain")} />
            <MoneyField {...fieldProps("leaveEncashment", "Eligible leave encashment", "Treated as uncertain")} />
            <MoneyField {...fieldProps("gratuity", "Eligible gratuity", "Treated as uncertain")} />
            <MoneyField
              {...fieldProps("confirmedReceivables", "Confirmed receivables", "Only money certain to reach you in the start month")}
            />
          </div>
        </Disclosure>

        <Disclosure title="Exit costs and one-time expenses" onOpen={advancedOpened}>
          <p className="text-xs text-foreground-secondary">
            All are paid in the start month. If your employer will deduct one from the settlement instead, reduce the
            settlement and do not enter it here.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyField {...fieldProps("noticeBuyout", "Notice period buyout you pay")} />
            <MoneyField {...fieldProps("retentionRepayment", "Retention bonus repayment")} />
            <MoneyField {...fieldProps("joiningBonusClawback", "Joining bonus clawback")} />
            <MoneyField {...fieldProps("oneTimeExpenses", "Other one-time expenses", "Moving, course fees, deposits")} />
          </div>
        </Disclosure>

        <Disclosure title="Estimate leave encashment, gratuity or buyout" onOpen={advancedOpened}>
          <ExitEstimators key={resetCount} startMonth={startMonth} onApply={update} />
        </Disclosure>

        <Disclosure title="Income during the break or a new job" onOpen={advancedOpened}>
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyField {...fieldProps("breakIncome", "Expected monthly income during the break", "After tax")} />
            <SelectField
              id="resignation-breakIncomeStartMonth"
              label="Month that income starts"
              value={form.breakIncomeStartMonth}
              onChange={(value) => update("breakIncomeStartMonth", value)}
              options={monthOptions(60)}
            />
            <SelectField
              id="resignation-newJobStartMonth"
              label="New job starts (optional)"
              value={form.newJobStartMonth}
              onChange={(value) => update("newJobStartMonth", value)}
              options={[{ value: "", label: "No new job planned" }, ...monthOptions(60)]}
              hint={
                errors.newJobStartMonth ? (
                  <span role="alert" className="text-negative">{errors.newJobStartMonth}</span>
                ) : (
                  "Month of the first salary; it replaces break income"
                )
              }
            />
            <MoneyField {...fieldProps("newJobTakeHome", "New monthly take-home")} />
          </div>
        </Disclosure>

        <Disclosure title="Savings you cannot use yet" onOpen={advancedOpened}>
          <MoneyField
            {...fieldProps("restrictedSavings", "Restricted savings", "PF, locked-in FD and similar. Shown, never counted")}
          />
        </Disclosure>

        <Disclosure title="Stress test settings" onOpen={advancedOpened}>
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField {...fieldProps("stressDelayMonths", "Settlement delay (months)")} />
            <NumberField {...fieldProps("stressExpenseIncreasePercent", "Expense increase (%)")} />
          </div>
        </Disclosure>

        <ValidationSummary messages={Object.values(errors)} />
      </form>

      {plan && parsed.ok ? (
        <ResignationResults plan={plan} input={parsed.input} startMonth={startMonth} illustrative={illustrative} />
      ) : (
        <p role="status" className="rounded-xl border border-border bg-surface p-4 text-sm text-foreground-secondary">
          {parsed.ok
            ? "Enter your liquid savings and at least one monthly expense (0 is allowed) to see your estimated runway."
            : "Fix the highlighted fields to see your estimated runway."}
        </p>
      )}
    </div>
  );
}
