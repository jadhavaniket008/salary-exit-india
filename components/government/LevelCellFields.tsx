"use client";

import { SelectField } from "@/components/tools/fields";
import { formatInr } from "@/lib/format-inr";
import { PAY_LEVELS, PAY_MATRIX, entryPay, isLevelOfficial, type PayLevel } from "@/lib/financial/government/pay-matrix";

export function levelName(level: PayLevel): string {
  return `Level ${level}${isLevelOfficial(level) ? "" : " (unconfirmed)"}`;
}

const LEVEL_OPTIONS = [
  { value: "" as const, label: "Select pay level" },
  ...PAY_LEVELS.map((level) => ({
    value: level,
    label: `${levelName(level)} · entry ${formatInr(entryPay(level))}`,
  })),
];

export function LevelField({ id, label, value, onChange }: {
  id: string;
  label: string;
  value: PayLevel | "";
  onChange: (value: PayLevel | "") => void;
}) {
  return (
    <SelectField<PayLevel | "">
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      options={LEVEL_OPTIONS}
      hint={value === "13" ? "The Level 13 column was read only in a third-party copy of the 2017 amendment." : undefined}
    />
  );
}

export function CellField({ id, label, level, value, onChange }: {
  id: string;
  label: string;
  level: PayLevel | "";
  value: string;
  onChange: (value: string) => void;
}) {
  const options = level
    ? PAY_MATRIX[level].map((pay, index) => ({ value: String(index + 1), label: `Cell ${index + 1} · ${formatInr(pay)}` }))
    : [{ value: "1", label: "Select a pay level first" }];
  return (
    <SelectField
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      options={options}
      hint="Each step down the column is one annual increment."
    />
  );
}
