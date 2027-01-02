"use client";

import { Card } from "@/components/ui";
import { ChoiceGroup, CheckboxField, Disclosure, MoneyField, NumberField, SelectField, Stat, StatGrid } from "@/components/tools/fields";
import { DateField, FormButtons, Note, Placeholder, useResultEvent, useToolForm } from "@/components/regulatory/parts";
import { trackEvent } from "@/lib/analytics/events";
import {
  computeEquity,
  EQUITY_EXAMPLE as EXAMPLE,
  LONG_TERM_MONTHS,
  type EquityInput,
  type Instrument,
  type ShareType,
} from "@/lib/financial/regulatory/equity";
import { formReader, type FormValues } from "@/lib/financial/regulatory/form";
import { formatInr } from "@/lib/format-inr";

const TOOL = "esop-rsu";

const EMPTY: FormValues = {
  instrument: "esop", shareType: "listed-india", shares: "", exercisePrice: "", fmv: "", exerciseDate: "",
  salary: "", regime: "new", otherDeductions: "", granted: "", vested: "", grantDate: "", vestDate: "",
  soldShares: "", salePrice: "", saleDate: "", otherLtcg: "", startup: "",
};

const EXAMPLE_VALUES: FormValues = {
  ...EMPTY,
  shares: String(EXAMPLE.shares),
  exercisePrice: String(EXAMPLE.exercisePrice),
  fmv: String(EXAMPLE.fmv),
  exerciseDate: EXAMPLE.exerciseDate,
  salary: String(EXAMPLE.salaryIncome),
  granted: "2000",
  vested: "1500",
  grantDate: "2024-07-01",
  vestDate: "2026-06-30",
  soldShares: String(EXAMPLE.sale?.shares ?? ""),
  salePrice: String(EXAMPLE.sale?.price ?? ""),
  saleDate: EXAMPLE.sale?.date ?? "",
};

function toInput(values: FormValues) {
  const { num, errors } = formReader(values);
  const instrument: Instrument = values.instrument === "rsu" ? "rsu" : "esop";
  // The sale is estimated only once all three sale fields are filled.
  const hasSale = [values.soldShares, values.salePrice, values.saleDate].every((v) => v.trim() !== "");
  const count = (key: string, label: string) => num(key, { label, fallback: 0 });
  const granted = count("granted", "Shares granted");
  const vested = count("vested", "Shares vested");
  const shares = num("shares", { label: instrument === "esop" ? "Shares exercised" : "Shares vested" });
  if (instrument === "esop") {
    if (granted > 0 && vested > granted) errors.vested = "Vested cannot be more than granted.";
    if (vested > 0 && shares > vested) errors.shares = "Exercised cannot be more than vested.";
  } else if (granted > 0 && shares > granted) {
    errors.shares = "Vested cannot be more than granted.";
  }
  const input: EquityInput = {
    instrument,
    shareType: values.shareType as ShareType,
    shares,
    exercisePrice: instrument === "esop" ? num("exercisePrice", { label: "Exercise price" }) : 0,
    fmv: num("fmv", { label: "Fair market value per share" }),
    exerciseDate: values.exerciseDate,
    salaryIncome: num("salary", { label: "Annual salary" }),
    regime: values.regime === "old" ? "old" : "new",
    otherOldRegimeDeductions: count("otherDeductions", "Other old-regime deductions"),
    sale: hasSale
      ? {
          shares: num("soldShares", { label: "Shares sold" }),
          price: num("salePrice", { label: "Sale price per share" }),
          date: values.saleDate,
          otherListedLtcg: count("otherLtcg", "Other long-term listed gains"),
        }
      : null,
  };
  if (values.grantDate && values.vestDate && values.vestDate < values.grantDate) {
    errors.vestDate = "Vesting cannot be before the grant.";
  }
  if (instrument === "esop" && values.vestDate && values.exerciseDate && values.exerciseDate < values.vestDate) {
    errors.exerciseDate = "Exercise cannot be before vesting.";
  }
  return { input, errors };
}

export function EsopRsuClient() {
  const { values, set, loadExample, reset, shown, touched, isExample } = useToolForm(TOOL, EMPTY, EXAMPLE_VALUES);
  const { input, errors: formErrors } = toInput(values);
  const computed = computeEquity(input);
  const errors = { ...(computed.ok ? {} : computed.errors), ...formErrors };
  const result = computed.ok && Object.keys(formErrors).length === 0 ? computed : null;
  useResultEvent(TOOL, result !== null && touched);

  const esop = input.instrument === "esop";
  const money = (key: string, label: string, hint?: string) => (
    <MoneyField id={`eq-${key}`} label={label} value={values[key]} onChange={set(key)} error={shown(errors, key)} hint={hint} />
  );
  const count = (key: string, label: string) => (
    <NumberField id={`eq-${key}`} label={label} value={values[key]} onChange={set(key)} error={shown(errors, key)} />
  );
  const date = (key: string, label: string, hint?: string) => (
    <DateField id={`eq-${key}`} label={label} value={values[key]} onChange={set(key)} error={shown(errors, key)} hint={hint} />
  );

  const perquisite = result?.perquisite;
  const sale = result?.sale ?? null;

  return (
    <div className="space-y-5">
      <Card className="space-y-4 p-4 sm:p-6">
        <ChoiceGroup
          name="eq-instrument"
          legend="Award type"
          value={input.instrument}
          onChange={set("instrument")}
          options={[
            { value: "esop", label: "ESOP (option)" },
            { value: "rsu", label: "RSU" },
          ]}
        />
        <SelectField
          id="eq-share-type"
          label="Shares"
          value={input.shareType}
          onChange={set("shareType")}
          options={[
            { value: "listed-india", label: "Listed in India" },
            { value: "unlisted-india", label: "Unlisted Indian company" },
            { value: "foreign", label: "Foreign company (listed abroad or unlisted)" },
          ]}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {count("shares", esop ? "Shares you exercise" : "Shares that vest")}
          {esop ? money("exercisePrice", "Exercise price per share (₹)") : null}
          {money(
            "fmv",
            `Fair market value per share on ${esop ? "exercise" : "vesting"} (₹)`,
            input.shareType === "listed-india" ? "Average of that day’s open and close" : "Merchant banker valuation, in rupees"
          )}
          {date("exerciseDate", esop ? "Exercise date" : "Vesting date")}
          {money("salary", "Salary this tax year without these shares (₹)", "Before standard deduction")}
        </div>
        <ChoiceGroup
          name="eq-regime"
          legend="Tax regime"
          value={input.regime}
          onChange={set("regime")}
          options={[
            { value: "new", label: "New" },
            { value: "old", label: "Old" },
          ]}
        />

        <Disclosure title="Sale of shares" onOpen={() => trackEvent("advanced_mode_open", { tool: TOOL }, { once: true })}>
          <div className="grid gap-4 sm:grid-cols-2">
            {count("soldShares", "Shares sold")}
            {money("salePrice", "Sale price per share (₹)", input.shareType === "foreign" ? "Your own rupee conversion" : undefined)}
            {date("saleDate", "Sale date", `Long term if more than ${LONG_TERM_MONTHS[input.shareType]} months later`)}
            {input.shareType === "listed-india" ? money("otherLtcg", "Other long-term listed gains that year (₹)", "They use up the ₹1.25 lakh exemption") : null}
          </div>
        </Disclosure>

        <Disclosure title="Grant, vesting and other details">
          <div className="grid gap-4 sm:grid-cols-2">
            {count("granted", "Shares granted")}
            {date("grantDate", "Grant date")}
            {esop ? count("vested", "Shares vested") : null}
            {esop ? date("vestDate", "Vesting date") : null}
            {input.regime === "old" ? money("otherDeductions", "Old-regime deductions a year (₹)", "Besides standard deduction, already within limits") : null}
          </div>
          <CheckboxField id="eq-startup" label="My employer is an eligible start-up (section 140)" checked={values.startup === "yes"} onChange={(v) => set("startup")(v ? "yes" : "")} />
        </Disclosure>

        <FormButtons onExample={loadExample} onReset={reset} isExample={isExample} />
      </Card>

      {values.startup === "yes" ? (
        <Note title="Start-up deferral is not calculated">
          <p>
            For an eligible start-up, tax is due within 14 days after the earliest of 60 months from the end of the tax year, sale of the shares, or leaving the employer. This tool does not compute that deferral or the amount payable later. The figure below is the tax as if due now.
          </p>
        </Note>
      ) : null}

      <section aria-live="polite" aria-label="Results" className="space-y-4">
        {!result || !perquisite ? (
          <Placeholder>Enter shares, value, date and salary to see the tax and cash needed.</Placeholder>
        ) : (
          <>
            <h2 className="text-lg font-semibold text-foreground">{esop ? "At exercise" : "At vesting"}</h2>
            <p className="text-sm text-foreground-secondary">
              Grant: no tax. {esop ? "Vesting: no tax. Exercise: the gain over your price is salary." : "Vesting: the value is salary."}
            </p>
            {perquisite.status === "computed" ? (
              <StatGrid>
                <Stat label="Taxable perquisite" value={formatInr(perquisite.value)} />
                <Stat label="Extra salary tax" value={formatInr(perquisite.tax)} helper="Includes surcharge and cess" />
                <Stat label="Exercise price to pay" value={formatInr(result.exerciseCost)} />
                <Stat label="Cash needed in total" value={formatInr(perquisite.cashNeeded)} helper="Price plus tax" />
              </StatGrid>
            ) : (
              <Note title="Perquisite tax not calculated">
                <p>{perquisite.reason}</p>
              </Note>
            )}

            <h2 className="text-lg font-semibold text-foreground">At sale</h2>
            {!sale ? (
              <Placeholder>Under “Sale of shares”, enter the shares sold, sale price and sale date to estimate capital gains tax.</Placeholder>
            ) : sale.status === "unsupported" ? (
              <Note title="Capital gains tax not calculated">
                <p>{sale.reason}</p>
              </Note>
            ) : (
              <>
                <StatGrid>
                  <Stat
                    label={sale.gain < 0 ? "Capital loss" : "Capital gain"}
                    value={formatInr(Math.abs(sale.gain))}
                    helper={`${sale.longTerm ? "Long term" : "Short term"}, ${sale.method === "slab" ? "slab rates" : sale.method}`}
                  />
                  <Stat label="Extra tax from the sale" value={formatInr(sale.tax)} />
                  <Stat label="Exemption used" value={formatInr(sale.exemptionUsed)} />
                  <Stat label="Sale money less this tax" value={formatInr(sale.proceeds - sale.tax)} helper="Before brokerage and remittance costs" />
                </StatGrid>
                {sale.gain < 0 ? <p className="text-sm text-foreground-secondary">Setting off or carrying forward a loss is not calculated.</p> : null}
                {sale.futureRates ? (
                  <p className="text-sm text-foreground-secondary">
                    This sale is after 31 March 2027. It assumes today’s rates continue; Budget 2027 or later law could change them.
                  </p>
                ) : null}
              </>
            )}
          </>
        )}
      </section>

      <Note title="Assumptions used">
        <ul className="list-inside list-disc space-y-1">
          <li>Cost of a sold share = the fair market value taxed at exercise or vesting. Cost-basis rules were not researched.</li>
          <li>The shares are allotted on the exercise or vesting date, and the holding period starts then.</li>
          {input.shareType === "listed-india" ? <li>Listed shares are sold on an exchange with securities transaction tax paid.</li> : null}
          {input.shareType === "foreign" ? <li>Foreign tax credit and currency conversion rules are not calculated. Enter rupee values you have worked out; any tax paid abroad is ignored.</li> : null}
          <li>Unused basic exemption is not set off against capital gains. Sell-to-cover and employer withholding timing are not modelled.</li>
        </ul>
      </Note>
    </div>
  );
}
