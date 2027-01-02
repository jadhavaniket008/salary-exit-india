"use client";

import { CheckboxField, ChoiceGroup, Disclosure, MoneyField, NumberField, SelectField } from "@/components/tools/fields";
import { formatInr } from "@/lib/format-inr";
import type { FieldErrors, GovFormValues } from "@/lib/financial/government/form";
import { isPayLevel } from "@/lib/financial/government/pay-matrix";
import {
  CGEGIS_MONTHLY,
  HRA_X_CITIES,
  TA_LISTED_CITIES,
  suggestedCgegisGroup,
  suggestedCghs,
} from "@/lib/financial/government/rates";
import { CellField, LevelField } from "./LevelCellFields";

type Props = {
  form: GovFormValues;
  errors: FieldErrors;
  update: (patch: Partial<GovFormValues>) => void;
  onAdvancedOpen: (section: string) => void;
};

export function SalaryInputs({ form, errors, update, onAdvancedOpen }: Props) {
  const level = isPayLevel(form.level) ? form.level : null;
  const cgegisGroup = form.cgegisChoice === "auto" ? (level ? suggestedCgegisGroup(level) : null) : form.cgegisChoice;

  return (
    <div className="space-y-4">
      <ChoiceGroup
        name="gov-pay-source"
        legend="Basic pay"
        value={form.paySource}
        onChange={(paySource) => update({ paySource })}
        options={[
          { value: "matrix", label: "Pick from pay matrix" },
          { value: "custom", label: "Enter my basic pay" },
        ]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <LevelField id="gov-level" label="Pay level" value={form.level} onChange={(value) => update({ level: value, cell: "1" })} />
        {form.paySource === "matrix" ? (
          <>
            <CellField id="gov-cell" label="Cell" level={form.level} value={form.cell} onChange={(cell) => update({ cell })} />
            {errors.cell ? <p role="alert" className="text-xs text-negative">{errors.cell}</p> : null}
          </>
        ) : (
          <MoneyField
            id="gov-basic"
            label="Basic pay per month"
            value={form.customBasic}
            onChange={(customBasic) => update({ customBasic })}
            error={errors.customBasic}
            hint="As on your payslip. The level still decides TA, CGHS and CGEGIS."
          />
        )}
        <SelectField
          id="gov-city"
          label="HRA city class"
          value={form.cityClass}
          onChange={(cityClass) => update({ cityClass })}
          options={[
            { value: "X", label: "X city" },
            { value: "Y", label: "Y city" },
            { value: "Z", label: "Z (other places)" },
          ]}
          hint={`X: ${HRA_X_CITIES.join(", ")} (urban agglomerations). For Y and Z, check your office’s classification.`}
        />
        <SelectField
          id="gov-pension"
          label="Pension scheme"
          value={form.pensionScheme}
          onChange={(pensionScheme) => update({ pensionScheme })}
          options={[
            { value: "nps", label: "NPS" },
            { value: "ups", label: "UPS (option under NPS)" },
            { value: "none", label: "Neither (old pension or other)" },
          ]}
          hint={form.pensionScheme === "none" ? "GPF is not calculated. Add your subscription under other deductions." : "Your share is 10% of basic + DA in both."}
        />
      </div>

      <Disclosure title="DA, HRA and transport allowance" onOpen={() => onAdvancedOpen("allowances")}>
        <SelectField
          id="gov-da"
          label="Dearness allowance rate"
          value={form.daChoice}
          onChange={(daChoice) => update({ daChoice })}
          options={[
            { value: "2026-07", label: "63% from 1 July 2026 (current)" },
            { value: "2026-01", label: "60% Jan–Jun 2026 (superseded)" },
            { value: "custom", label: "My own assumed rate (hypothetical)" },
          ]}
          hint="The DA rate due from 1 January 2027 had not been announced on 31 December 2026."
        />
        {form.daChoice === "custom" ? (
          <NumberField id="gov-da-custom" label="Assumed DA rate (%)" value={form.customDa} onChange={(customDa) => update({ customDa })} error={errors.customDa} />
        ) : null}
        <CheckboxField
          id="gov-quarters"
          label="I live in government accommodation (no HRA)"
          checked={form.governmentAccommodation}
          onChange={(governmentAccommodation) => update({ governmentAccommodation })}
        />
        <SelectField
          id="gov-ta-place"
          label="Transport allowance place"
          value={form.transport}
          onChange={(transport) => update({ transport })}
          options={[
            { value: "auto", label: "Follow HRA class (X = listed city)" },
            { value: "listed", label: "Listed city (higher rate)" },
            { value: "other", label: "Other place" },
            { value: "none", label: "No transport allowance (official transport)" },
          ]}
          hint={`Unconfirmed list of higher-rate cities: ${TA_LISTED_CITIES.join(", ")}.`}
        />
        {form.transport !== "none" ? (
          <MoneyField
            id="gov-ta-amount"
            label="Transport allowance before DA (optional)"
            value={form.transportOverride}
            onChange={(transportOverride) => update({ transportOverride })}
            error={errors.transportOverride}
            hint="Blank uses the suggested table, which is unconfirmed. Change it to match your payslip (for example double rate for eligible disabled employees)."
          />
        ) : null}
        <MoneyField
          id="gov-other-allowances"
          label="Other taxable allowances per month (optional)"
          value={form.otherAllowances}
          onChange={(otherAllowances) => update({ otherAllowances })}
          error={errors.otherAllowances}
        />
      </Disclosure>

      <Disclosure title="CGHS, CGEGIS and other deductions" onOpen={() => onAdvancedOpen("deductions")}>
        <CheckboxField id="gov-cghs-member" label="CGHS subscription is deducted" checked={form.cghsMember} onChange={(cghsMember) => update({ cghsMember })} />
        {form.cghsMember ? (
          <MoneyField
            id="gov-cghs"
            label="CGHS per month (optional)"
            value={form.cghsOverride}
            onChange={(cghsOverride) => update({ cghsOverride })}
            error={errors.cghsOverride}
            hint={`Unconfirmed${level ? `: suggested ${formatInr(suggestedCghs(level))} for Level ${level}` : " rate by pay level"}. Change it if your payslip differs.`}
          />
        ) : null}
        <SelectField
          id="gov-cgegis-group"
          label="CGEGIS group"
          value={form.cgegisChoice}
          onChange={(cgegisChoice) => update({ cgegisChoice })}
          options={[
            { value: "auto", label: "Suggest from pay level (unconfirmed)" },
            { value: "A", label: "Group A" },
            { value: "B", label: "Group B" },
            { value: "C", label: "Group C" },
            { value: "D", label: "Group D" },
            { value: "none", label: "Not deducted" },
          ]}
        />
        {form.cgegisChoice !== "none" ? (
          <MoneyField
            id="gov-cgegis"
            label="CGEGIS per month (optional)"
            value={form.cgegisOverride}
            onChange={(cgegisOverride) => update({ cgegisOverride })}
            error={errors.cgegisOverride}
            hint={`1990 rates, continuation unconfirmed${cgegisGroup && cgegisGroup !== "none" ? `: ${formatInr(CGEGIS_MONTHLY[cgegisGroup])} for Group ${cgegisGroup}` : ""}.`}
          />
        ) : null}
        <MoneyField
          id="gov-pt"
          label="Professional tax per month (optional)"
          value={form.professionalTax}
          onChange={(professionalTax) => update({ professionalTax })}
          error={errors.professionalTax}
          hint="Depends on your state. Copy it from your payslip; blank means not included."
        />
        <MoneyField
          id="gov-other-deductions"
          label="Other monthly deductions (optional)"
          value={form.otherDeductions}
          onChange={(otherDeductions) => update({ otherDeductions })}
          error={errors.otherDeductions}
          hint="For example GPF, licence fee or recoveries."
        />
      </Disclosure>

      <Disclosure title={`Income tax: ${form.regime === "new" ? "new" : "old"} regime`} onOpen={() => onAdvancedOpen("tax")}>
        <ChoiceGroup
          name="gov-regime"
          legend="Tax regime for Tax Year 2026–27"
          value={form.regime}
          onChange={(regime) => update({ regime })}
          options={[
            { value: "new", label: "New (default)" },
            { value: "old", label: "Old" },
          ]}
        />
        {form.regime === "old" ? (
          <>
            <MoneyField id="gov-rent" label="Rent you pay per month (optional)" value={form.monthlyRent} onChange={(monthlyRent) => update({ monthlyRent })} error={errors.monthlyRent} />
            <CheckboxField
              id="gov-rent-50"
              label="Rented home is in Mumbai, Kolkata, Delhi, Chennai, Hyderabad, Pune, Ahmedabad or Bengaluru"
              checked={form.rentInHalfSalaryCity}
              onChange={(rentInHalfSalaryCity) => update({ rentInHalfSalaryCity })}
            />
            <MoneyField
              id="gov-s123"
              label="Section 123 (earlier 80C) amounts per year (optional)"
              value={form.section123}
              onChange={(section123) => update({ section123 })}
              error={errors.section123}
              hint="Capped at ₹1,50,000. Up to ₹50,000 of your NPS/UPS share is already deducted separately; do not enter it again."
            />
            <MoneyField
              id="gov-other-old"
              label="Other old-regime deductions per year (optional)"
              value={form.otherOldDeductions}
              onChange={(otherOldDeductions) => update({ otherOldDeductions })}
              error={errors.otherOldDeductions}
              hint="For example health insurance or CGHS under Section 126, within your own eligibility."
            />
          </>
        ) : null}
      </Disclosure>
    </div>
  );
}
