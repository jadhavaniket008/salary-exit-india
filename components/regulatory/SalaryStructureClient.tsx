"use client";

import { Card } from "@/components/ui";
import { ChoiceGroup, CheckboxField, CompareTable, Disclosure, MoneyField, NumberField, SelectField, Stat, StatGrid } from "@/components/tools/fields";
import { FormButtons, Note, Placeholder, useResultEvent, useToolForm } from "@/components/regulatory/parts";
import { trackEvent } from "@/lib/analytics/events";
import { formReader, type FormValues } from "@/lib/financial/regulatory/form";
import {
  evaluateStructures,
  HRA_50_PERCENT_CITIES,
  STRUCTURE_EXAMPLE as EXAMPLE,
  usefulHra,
  type StructureId,
  type StructureInput,
} from "@/lib/financial/regulatory/structure";
import { formatSignedInr } from "@/lib/financial/money";
import { CalculatorShare } from "@/components/sharing/CalculatorShare";
import { takeHomeChangeCards } from "@/lib/sharing/calculator-cards";
import { ROUTES } from "@/lib/routes";
import { formatInr } from "@/lib/format-inr";

const TOOL = "salary-structure";

const EMPTY: FormValues = {
  gross: "", basic: "", hra: "", ltc: "", rent: "", city: "", ltcFare: "", ltcUsed: "",
  pfMode: "statutory-ceiling", regime: "new", npsPercent: "", government: "", professionalTax: "",
  other123: "", healthSelf: "", healthParents: "", parentSenior: "", ownNps: "", homeInterest: "",
};

const EXAMPLE_VALUES: FormValues = {
  ...EMPTY,
  gross: String(EXAMPLE.grossAnnual),
  basic: String(EXAMPLE.basicDaAnnual),
  hra: String(EXAMPLE.hraAnnual),
  rent: String(EXAMPLE.rentAnnual),
  city: "yes",
  npsPercent: String(EXAMPLE.npsPercent),
};

const LABELS: Record<StructureId, string> = {
  "new-now": "New regime, as now",
  "new-nps": "New regime + employer NPS",
  "old-now": "Old regime, as now",
  "old-arranged": "Old regime, HRA / LTC arranged",
  "old-arranged-nps": "Old, arranged + employer NPS",
};

function toInput(values: FormValues) {
  const { num, errors } = formReader(values);
  const money = (key: string, label: string) => num(key, { label, fallback: 0 });
  const gross = num("gross", { label: "Annual salary" });
  const basic = num("basic", { label: "Annual Basic + DA" });
  const hra = money("hra", "Annual HRA");
  const ltc = money("ltc", "Annual LTC allowance");
  if (!errors.gross && !errors.basic && basic + hra + ltc > gross) {
    errors.basic = "Basic + DA, HRA and LTC together cannot be more than the salary.";
  }
  const input: StructureInput = {
    grossAnnual: gross,
    basicDaAnnual: basic,
    hraAnnual: hra,
    ltcAnnual: ltc,
    rentAnnual: money("rent", "Annual rent"),
    higherHraCity: values.city === "yes",
    ltcFare: money("ltcFare", "Eligible travel fare"),
    ltcJourneyAvailable: values.ltcUsed !== "yes",
    pfMode: values.pfMode === "full-basic" || values.pfMode === "none" ? values.pfMode : "statutory-ceiling",
    currentRegime: values.regime === "old" ? "old" : "new",
    npsPercent: num("npsPercent", { label: "Employer NPS percentage", fallback: 14, max: 14 }),
    governmentEmployer: values.government === "yes",
    professionalTaxAnnual: num("professionalTax", { label: "Professional tax a year", fallback: 0, max: 2_500 }),
    other123: money("other123", "Other section 123 investments"),
    healthSelf: money("healthSelf", "Health premium for self and family"),
    healthParents: money("healthParents", "Health premium for parents"),
    parentIsSenior: values.parentSenior === "yes",
    ownNps: money("ownNps", "Your own extra NPS"),
    homeLoanInterest: money("homeInterest", "Home-loan interest"),
  };
  return { input, errors };
}

export function SalaryStructureClient() {
  const { values, set, loadExample, reset, shown, touched, isExample } = useToolForm(TOOL, EMPTY, EXAMPLE_VALUES);
  const { input, errors } = toInput(values);
  const ready = Object.keys(errors).length === 0 && input.grossAnnual > 0 && input.basicDaAnnual > 0;
  const structures = ready ? evaluateStructures(input) : null;
  useResultEvent(TOOL, ready && touched);

  const field = (key: string, label: string, hint?: string) => (
    <MoneyField id={`ss-${key}`} label={label} value={values[key]} onChange={set(key)} error={shown(errors, key)} hint={hint} />
  );
  const check = (key: string, label: string) => (
    <CheckboxField id={`ss-${key}`} label={label} checked={values[key] === "yes"} onChange={(v) => set(key)(v ? "yes" : "")} />
  );

  const currentId: StructureId = input.currentRegime === "new" ? "new-now" : "old-now";
  const current = structures?.find((s) => s.id === currentId);
  const most = structures?.reduce((best, s) => (s.monthlyTakeHome > best.monthlyTakeHome + 0.5 ? s : best), structures[0]);
  const nps = structures?.find((s) => s.id === (input.currentRegime === "new" ? "new-nps" : "old-arranged-nps"));
  const arranged = structures?.find((s) => s.id === "old-arranged");

  return (
    <div className="space-y-5">
      <Card className="space-y-4 p-4 sm:p-6">
        <p className="text-sm text-foreground-secondary">Enter yearly amounts. Fixed salary means everything paid as salary, before tax and PF, not CTC.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("gross", "Fixed salary a year (₹)")}
          {field("basic", "Basic + DA a year (₹)")}
          {field("hra", "HRA a year (₹)", "0 if none")}
          {field("rent", "Rent you actually pay a year (₹)", "0 if you do not rent")}
        </div>
        <ChoiceGroup
          name="ss-regime"
          legend="Your regime now"
          value={input.currentRegime}
          onChange={set("regime")}
          options={[
            { value: "new", label: "New" },
            { value: "old", label: "Old" },
          ]}
        />
        {check("city", `I rent in ${HRA_50_PERCENT_CITIES}`)}

        <Disclosure title="Employer NPS, LTC and PF" onOpen={() => trackEvent("advanced_mode_open", { tool: TOOL }, { once: true })}>
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField id="ss-nps" label="Employer NPS, % of Basic + DA" value={values.npsPercent} onChange={set("npsPercent")} error={shown(errors, "npsPercent")} hint="Blank = 14%" />
            {field("ltc", "LTC allowance in salary (₹)")}
            {field("ltcFare", "Eligible travel fare this year (₹)", "A real journey, travel fare only")}
            <SelectField
              id="ss-pf"
              label="Employee PF (unchanged in all options)"
              value={input.pfMode}
              onChange={set("pfMode")}
              options={[
                { value: "statutory-ceiling", label: "12% up to the ₹25,000 ceiling" },
                { value: "full-basic", label: "12% of full Basic + DA" },
                { value: "none", label: "No PF" },
              ]}
            />
          </div>
          {check("ltcUsed", "I have already used both LTC journeys for 2026–2029")}
          {check("government", "I work for the Central or a State Government")}
        </Disclosure>

        <Disclosure title="Your own old-regime deductions">
          <div className="grid gap-4 sm:grid-cols-2">
            {field("other123", "Other section 123 (earlier 80C) amounts (₹)", "Employee PF is already counted; combined cap ₹1.5 lakh")}
            {field("healthSelf", "Health premium, self and family (₹)", "Section 126, cap ₹25,000")}
            {field("healthParents", "Health premium, parents (₹)", "Cap ₹25,000, or ₹50,000 for a senior parent")}
            {field("ownNps", "Your own extra NPS (₹)", "Cap ₹50,000")}
            {field("homeInterest", "Home-loan interest, self-occupied (₹)", "Cap ₹2 lakh, conditions apply")}
            {field("professionalTax", "Professional tax a year (₹)", "Depends on your state")}
          </div>
          {check("parentSenior", "A parent covered is 60 or older")}
        </Disclosure>

        <FormButtons onExample={loadExample} onReset={reset} isExample={isExample} />
      </Card>

      <section aria-live="polite" aria-label="Results" className="space-y-4">
        {!structures || !current || !most || !nps || !arranged ? (
          <Placeholder>Enter your fixed salary and Basic + DA to compare structures.</Placeholder>
        ) : (
          <>
            <StatGrid>
              <Stat label="Most monthly take-home" value={formatInr(most.monthlyTakeHome)} helper={LABELS[most.id]} />
              <Stat label="Against your structure now" value={`${formatSignedInr(most.monthlyTakeHome - current.monthlyTakeHome)} a month`} />
            </StatGrid>
            <CompareTable
              caption="Tax, take-home and retirement savings for each lawful structure"
              columns={["Tax a year", "Take-home a month", "Retirement a year"]}
              rows={structures.map((s) => ({
                label: s.id === currentId ? `${LABELS[s.id]} (yours)` : LABELS[s.id],
                values: [formatInr(s.annualTax), formatInr(s.monthlyTakeHome), formatInr(s.retirementSavings)],
              }))}
            />
            <Note title="What each change needs">
              <ul className="list-inside list-disc space-y-1">
                <li>Regime: the old regime is an option you choose; tell your employer and check it when you file.</li>
                <li>
                  Employer NPS ({formatInr(nps.employerNps)} a year here): your employer must offer it. It moves part of your special allowance into your NPS account, so cash falls while retirement savings rise, and withdrawals are restricted.
                  {nps.npsLimited ? " Your special allowance is too small for the full percentage, so it is limited." : ""}
                </li>
                <li>
                  HRA:{" "}
                  {usefulHra(input) > 0
                    ? `for this rent and Basic, the exemption stops rising above ${formatInr(usefulHra(input))} of HRA a year.`
                    : "this rent gives no exemption on this Basic."}{" "}
                  The arranged option uses {formatInr(arranged.hra)} of HRA (exempt {formatInr(arranged.hraExemption)}). Your employer must agree; you need rent actually paid and Form 124 (earlier 12BB) details, with the landlord’s PAN if rent is above ₹1 lakh a year.
                </li>
                <li>
                  LTC (exempt here: {formatInr(arranged.ltcExemption)}): your employer must offer it. Only the actual travel fare of a real journey counts, for up to two journeys in 2026–2029, with proof.
                </li>
                {structures.some((s) => s.taxablePerquisite > 0) ? (
                  <li>Employer PF plus NPS above ₹7.5 lakh is added to taxable salary. Returns on the excess are also taxable and are not estimated.</li>
                ) : null}
              </ul>
            </Note>

            <CalculatorShare
              tool={TOOL}
              path={ROUTES.salaryStructureOptimiser}
              cards={takeHomeChangeCards({
                kicker: "Salary structure check",
                headline: "Can a different salary structure raise my take-home?",
                label: "change in monthly take-home with the best lawful option",
                before: current.monthlyTakeHome,
                after: most.monthlyTakeHome,
                supporting: ["Employer agreement and real expenses needed", "Amounts are not shown"],
                cta: "Compare your own structures",
                illustrative: isExample,
              })}
            />
          </>
        )}
      </section>

      <Note title="What this does not do">
        <p>Claim only expenses you really incur and can prove. PF, gratuity and other statutory contributions stay as they are in every option.</p>
      </Note>
    </div>
  );
}
