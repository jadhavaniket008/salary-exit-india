"use client";

import { FormField } from "@/components/ui";
import {
  PROFESSIONAL_TAX_STATES,
  type ProfessionalTaxGender,
  type ProfessionalTaxStateCode,
} from "@/lib/config/professional-tax";
import { computeProfessionalTax } from "@/lib/calculators/professional-tax";

export function ProfessionalTaxStateFields({
  state,
  gender,
  monthlySalary,
  onState,
  onGender,
  onApplyAnnual,
}: {
  state: ProfessionalTaxStateCode;
  gender: ProfessionalTaxGender;
  monthlySalary: number | null;
  onState: (state: ProfessionalTaxStateCode) => void;
  onGender: (gender: ProfessionalTaxGender) => void;
  onApplyAnnual: (annual: number) => void;
}) {
  const info = PROFESSIONAL_TAX_STATES.find((s) => s.code === state);
  const estimate =
    monthlySalary !== null && monthlySalary >= 0 && state !== "OTHER"
      ? computeProfessionalTax({ state, monthlySalary, gender })
      : null;

  return (
    <div className="space-y-3">
      <FormField label="State for professional tax" id="pt-state" hint={info?.notes}>
        <select
          id="pt-state"
          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
          value={state}
          onChange={(e) => onState(e.target.value as ProfessionalTaxStateCode)}
        >
          {PROFESSIONAL_TAX_STATES.map((s) => (
            <option key={s.code} value={s.code}>
              {s.label}
            </option>
          ))}
        </select>
      </FormField>
      {state === "MH" ? (
        <FormField label="Gender for Maharashtra professional tax" id="pt-gender">
          <select
            id="pt-gender"
            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            value={gender}
            onChange={(e) => onGender(e.target.value as ProfessionalTaxGender)}
          >
            <option value="unspecified">Not specified (uses the men&apos;s schedule)</option>
            <option value="male">Man</option>
            <option value="female">Woman</option>
          </select>
        </FormField>
      ) : null}
      {estimate?.status === "ok" ? (
        <p className="text-xs text-foreground-muted">
          Schedule estimate: ₹{Math.round(estimate.annual).toLocaleString("en-IN")} a year
          {monthlySalary !== null ? ` at ₹${Math.round(monthlySalary).toLocaleString("en-IN")} a month` : ""}.{" "}
          <button
            type="button"
            className="font-medium underline"
            onClick={() => onApplyAnnual(Math.round(estimate.annual))}
          >
            Use this amount
          </button>
        </p>
      ) : null}
      {estimate?.status === "unmodelled" ? (
        <p className="text-xs text-foreground-muted">{estimate.message}</p>
      ) : null}
    </div>
  );
}

export function AgeBandField({
  value,
  onChange,
}: {
  value: "under60" | "senior" | "superSenior";
  onChange: (value: "under60" | "senior" | "superSenior") => void;
}) {
  return (
    <FormField
      label="Age during the tax year (old regime)"
      id="age-band"
      hint="Old-regime slabs differ at 60 and 80. New-regime slabs do not change with age."
    >
      <select
        id="age-band"
        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value as "under60" | "senior" | "superSenior")}
      >
        <option value="under60">Under 60</option>
        <option value="senior">60 to 79</option>
        <option value="superSenior">80 or older</option>
      </select>
    </FormField>
  );
}
