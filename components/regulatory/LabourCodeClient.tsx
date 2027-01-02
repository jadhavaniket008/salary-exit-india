"use client";

import { Card } from "@/components/ui";
import { ChoiceGroup, CheckboxField, CompareTable, Disclosure, MoneyField, NumberField, Stat, StatGrid } from "@/components/tools/fields";
import { FormButtons, Note, Placeholder, useResultEvent, useToolForm } from "@/components/regulatory/parts";
import { trackEvent } from "@/lib/analytics/events";
import { formReader, type FormValues } from "@/lib/financial/regulatory/form";
import {
  LABOUR_CODE_EXAMPLE as EXAMPLE,
  simulateLabourCode,
  type GratuityInTotal,
  type LabourCodeInput,
} from "@/lib/financial/regulatory/labour-code";
import { formatSignedInr } from "@/lib/financial/money";
import { CalculatorShare } from "@/components/sharing/CalculatorShare";
import { takeHomeChangeCards } from "@/lib/sharing/calculator-cards";
import { ROUTES } from "@/lib/routes";
import { formatInr } from "@/lib/format-inr";

const TOOL = "labour-code-salary";

const EMPTY: FormValues = {
  basicDa: "", hra: "", conveyance: "", specialExpense: "", otherAllowances: "",
  statutoryBonus: "", overtime: "", commission: "", employerPf: "", gratuityProvision: "",
  gratuityInTotal: "exclude", pfOnFullWage: "", yearsOfService: "", fixedTerm: "",
  costMode: "ctc-fixed", regime: "new", professionalTax: "", otherDeductions: "",
};

const EXAMPLE_VALUES: FormValues = {
  ...EMPTY,
  basicDa: String(EXAMPLE.basicDa),
  hra: String(EXAMPLE.hra),
  conveyance: String(EXAMPLE.conveyance),
  yearsOfService: String(EXAMPLE.yearsOfService),
  professionalTax: String(EXAMPLE.professionalTaxAnnual),
};

function toInput(values: FormValues) {
  const { num, errors } = formReader(values);
  const money = (key: string, label: string) => num(key, { label, fallback: 0 });
  const optional = (key: string, label: string) =>
    (values[key] ?? "").trim() === "" ? null : num(key, { label, fallback: 0 });
  const input: LabourCodeInput = {
    basicDa: num("basicDa", { label: "Basic + DA" }),
    hra: money("hra", "HRA"),
    conveyance: money("conveyance", "Conveyance or travel allowance"),
    specialExpense: money("specialExpense", "Special job expense sums"),
    otherAllowances: money("otherAllowances", "Other allowances"),
    statutoryBonus: money("statutoryBonus", "Statutory bonus"),
    overtime: money("overtime", "Overtime"),
    commission: money("commission", "Commission"),
    employerPf: optional("employerPf", "Employer PF"),
    gratuityProvision: optional("gratuityProvision", "Gratuity provision"),
    gratuityInTotal: values.gratuityInTotal as GratuityInTotal,
    pfOnFullWage: values.pfOnFullWage === "yes",
    yearsOfService: num("yearsOfService", { label: "Years of service", fallback: 0, max: 60 }),
    fixedTerm: values.fixedTerm === "yes",
    costMode: values.costMode === "employer-pays" ? "employer-pays" : "ctc-fixed",
    regime: values.regime === "old" ? "old" : "new",
    professionalTaxAnnual: num("professionalTax", { label: "Professional tax a year", fallback: 0, max: 2_500 }),
    otherOldRegimeDeductions: money("otherDeductions", "Other old-regime deductions"),
  };
  return { input, errors };
}

export function LabourCodeClient() {
  const { values, set, loadExample, reset, shown, touched, isExample } = useToolForm(TOOL, EMPTY, EXAMPLE_VALUES);
  const { input, errors } = toInput(values);
  const ready = Object.keys(errors).length === 0 && input.basicDa > 0;
  const result = ready ? simulateLabourCode(input) : null;
  useResultEvent(TOOL, ready && touched);

  const field = (key: string, label: string, hint?: string) => (
    <MoneyField id={`lc-${key}`} label={label} value={values[key]} onChange={set(key)} error={shown(errors, key)} hint={hint} />
  );

  const [today, gratuityOnly, both] = result?.scenarios ?? [];
  const included = result ? (input.gratuityInTotal === "include" ? result.test : result.otherReading) : null;
  const excluded = result ? (input.gratuityInTotal === "exclude" ? result.test : result.otherReading) : null;

  return (
    <div className="space-y-5">
      <Card className="space-y-4 p-4 sm:p-6">
        <p className="text-sm text-foreground-secondary">Enter monthly amounts from your salary structure.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("basicDa", "Basic + DA a month (₹)", "Include any retaining allowance")}
          {field("hra", "HRA a month (₹)")}
          {field("conveyance", "Conveyance / travel allowance (₹)")}
          {field("otherAllowances", "Other allowances (₹)", "A general “special” or flexi allowance counts as wages")}
        </div>

        <ChoiceGroup
          name="lc-gratuity-base"
          legend="50% test: is gratuity counted in total pay? The two Ministry FAQs differ."
          value={input.gratuityInTotal}
          onChange={set("gratuityInTotal")}
          options={[
            { value: "exclude", label: "Not counted (16 March 2026 FAQ)" },
            { value: "include", label: "Counted (30 December 2025 FAQ example)" },
          ]}
        />

        <Disclosure title="Other pay items in the test" onOpen={() => trackEvent("advanced_mode_open", { tool: TOOL }, { once: true })}>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("specialExpense", "Sums to cover special job expenses (₹)", "An excluded item, not a general special allowance")}
            {field("statutoryBonus", "Statutory bonus, monthly equivalent (₹)", "Only if not part of your employment terms")}
            {field("overtime", "Overtime (₹)")}
            {field("commission", "Commission (₹)")}
            {field("employerPf", "Employer PF counted in the test (₹)", "Blank = 12% of your PF wage today")}
            {field("gratuityProvision", "Gratuity shown in your CTC (₹ a month)", "Blank = 15/26 of a month’s Basic a year")}
          </div>
        </Disclosure>

        <Disclosure title="Service, PF, tax and cost assumptions">
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField id="lc-years" label="Years of service" value={values.yearsOfService} onChange={set("yearsOfService")} error={shown(errors, "yearsOfService")} hint="For example 6.5" />
            {field("professionalTax", "Professional tax a year (₹)", "Depends on your state; up to ₹2,500")}
          </div>
          <CheckboxField id="lc-fixed-term" label="I am on a fixed-term contract" checked={input.fixedTerm} onChange={(v) => set("fixedTerm")(v ? "yes" : "")} />
          <CheckboxField id="lc-full-pf" label="My PF is already paid on wages above ₹25,000" checked={input.pfOnFullWage} onChange={(v) => set("pfOnFullWage")(v ? "yes" : "")} />
          <ChoiceGroup
            name="lc-cost"
            legend="If PF or gratuity provision goes up"
            value={input.costMode}
            onChange={set("costMode")}
            options={[
              { value: "ctc-fixed", label: "CTC stays the same" },
              { value: "employer-pays", label: "Employer pays extra" },
            ]}
          />
          <ChoiceGroup
            name="lc-regime"
            legend="Tax regime"
            value={input.regime}
            onChange={set("regime")}
            options={[
              { value: "new", label: "New" },
              { value: "old", label: "Old" },
            ]}
          />
          {input.regime === "old" ? field("otherDeductions", "Other old-regime deductions a year (₹)", "Besides standard deduction, PF and professional tax") : null}
        </Disclosure>

        <FormButtons onExample={loadExample} onReset={reset} isExample={isExample} />
      </Card>

      <section aria-live="polite" aria-label="Results" className="space-y-4">
        {!result || !included || !excluded ? (
          <Placeholder>Enter your Basic + DA to see the wage figure and its effects.</Placeholder>
        ) : (
          <>
            <StatGrid>
              <Stat label="Wages under the code definition, a month" value={formatInr(result.test.wages)} helper={`${formatSignedInr(result.test.wages - input.basicDa)} against Basic + DA`} />
              <Stat label="Added back by the 50% rule" value={formatInr(result.test.addBack)} helper={result.test.addBack > 0 ? "Excluded items are above half of total pay" : "Excluded items are within the limit"} />
            </StatGrid>

            <CompareTable
              caption="The 50% test under each FAQ reading"
              columns={["Gratuity not counted", "Gratuity counted"]}
              rows={[
                { label: "Total pay in the test", values: [formatInr(excluded.totalRemuneration), formatInr(included.totalRemuneration)] },
                { label: "Excluded items", values: [formatInr(excluded.excluded), formatInr(included.excluded)] },
                { label: "50% limit", values: [formatInr(excluded.exclusionLimit), formatInr(included.exclusionLimit)] },
                { label: "Added back", values: [formatInr(excluded.addBack), formatInr(included.addBack)] },
                { label: "Wages", values: [formatInr(excluded.wages), formatInr(included.wages)] },
              ]}
            />

            <CompareTable
              caption="Effect on PF, gratuity, take-home and employer cost"
              columns={["On Basic + DA", "Code wage: gratuity", "Code wage: plus PF (scenario)"]}
              rows={[
                { label: "Your PF a month", values: [today, gratuityOnly, both].map((s) => formatInr(s.employeePf)) },
                { label: "Employer PF a month", values: [today, gratuityOnly, both].map((s) => formatInr(s.employerPf)) },
                { label: "Gratuity per year of service", values: [today, gratuityOnly, both].map((s) => formatInr(s.gratuityPerYear)) },
                { label: "Gratuity at your service", values: [today, gratuityOnly, both].map((s) => (input.yearsOfService === 0 ? "Enter years" : s.gratuityAtService.eligible ? formatInr(s.gratuityAtService.amount) : "Not yet eligible")) },
                { label: "Gratuity provision a month", values: [today, gratuityOnly, both].map((s) => formatInr(s.gratuityProvision)) },
                { label: "Cash pay a month", values: [today, gratuityOnly, both].map((s) => formatInr(s.cashGross)) },
                { label: "Take-home a month", values: [today, gratuityOnly, both].map((s) => formatInr(s.monthlyTakeHome)) },
                { label: "Employer cost a month", values: [today, gratuityOnly, both].map((s) => formatInr(s.monthlyEmployerCost)) },
              ]}
            />

            <Note title="Read these with the figures">
              <ul className="list-inside list-disc space-y-1">
                <li>The third column is a scenario. No EPFO circular applying the 50% add-back to PF was found.</li>
                <li>State rules under the Labour Codes differ and are still being finalised in some states.</li>
                <li>
                  Gratuity needs {input.fixedTerm ? "one year on a fixed-term contract (pro rata; the law does not define rounding)" : "five years of continuous service (not required on death or disablement)"}. The statutory maximum is ₹20 lakh; a contract may give more.
                  {both.gratuityAtService.cappedAt20Lakh ? " Your figure is limited to that maximum." : ""}
                </li>
                <li>The law limits excluded allowances. It does not say Basic must be 50% of CTC.</li>
              </ul>
            </Note>

            <CalculatorShare
              tool={TOOL}
              path={ROUTES.labourCodeSalaryCalculator}
              cards={takeHomeChangeCards({
                kicker: "Labour Code salary check",
                headline: "Could the new wage definition change my take-home?",
                label: "change in monthly take-home in the PF-on-code-wage scenario",
                before: today.monthlyTakeHome,
                after: both.monthlyTakeHome,
                supporting: ["A scenario, not a confirmed EPFO rule", "Amounts are not shown"],
                cta: "Check your own salary structure",
                illustrative: isExample,
              })}
            />
          </>
        )}
      </section>
    </div>
  );
}
