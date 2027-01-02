"use client";

import { ChoiceGroup, MoneyField, NumberField } from "@/components/tools/fields";
import { FormField, Input } from "@/components/ui";
import { MAX_ROLE_TITLE_LENGTH, type OfferFieldErrors, type OfferFields } from "@/lib/business/offer";

export function OfferFieldsForm({ idPrefix, values, errors, onChange, showRole = false }: {
  idPrefix: string;
  values: OfferFields;
  errors: OfferFieldErrors;
  onChange: (patch: Partial<OfferFields>) => void;
  showRole?: boolean;
}) {
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {showRole ? (
        <FormField id={id("role")} label="Role title" error={errors.roleTitle} className="sm:col-span-2">
          <Input
            id={id("role")}
            autoComplete="off"
            maxLength={MAX_ROLE_TITLE_LENGTH}
            value={values.roleTitle}
            onChange={(e) => onChange({ roleTitle: e.target.value })}
          />
        </FormField>
      ) : null}
      <MoneyField
        id={id("ctc")}
        label="Fixed CTC (₹ a year)"
        hint="Without variable pay or joining bonus"
        value={values.fixedCtc}
        error={errors.fixedCtc}
        onChange={(fixedCtc) => onChange({ fixedCtc })}
      />
      <MoneyField
        id={id("variable")}
        label="Variable target (₹ a year, optional)"
        value={values.variablePay}
        error={errors.variablePay}
        onChange={(variablePay) => onChange({ variablePay })}
      />
      <MoneyField
        id={id("bonus")}
        label="Joining bonus (₹ one time, optional)"
        value={values.joiningBonus}
        error={errors.joiningBonus}
        onChange={(joiningBonus) => onChange({ joiningBonus })}
      />
      <NumberField
        id={id("basic")}
        label="Basic share of fixed CTC (%)"
        value={values.basicSharePercent}
        error={errors.basicSharePercent}
        onChange={(basicSharePercent) => onChange({ basicSharePercent })}
      />
      <div className="sm:col-span-2">
        <ChoiceGroup
          name={id("regime")}
          legend="Tax regime"
          value={values.regime}
          onChange={(regime) => onChange({ regime })}
          options={[
            { value: "new", label: "New regime" },
            { value: "old", label: "Old regime" },
          ]}
        />
      </div>
    </div>
  );
}
