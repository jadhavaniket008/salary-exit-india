"use client";

import type { ReactNode } from "react";
import { FormField, Input } from "@/components/ui";
import { formatInr } from "@/lib/format-inr";
import { normalizeNumericInputString } from "@/lib/validation/sanitize";

/** Form and result primitives shared by v2 tools. */

type FieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  error?: string;
  placeholder?: string;
};

function rupeePreview(value: string): string | null {
  const normalized = normalizeNumericInputString(value.replace(/₹/g, ""));
  const n = Number(normalized);
  return normalized !== "" && Number.isFinite(n) && Math.abs(n) >= 1000 ? formatInr(n) : null;
}

/** Rupee input with a live Indian-format preview. */
export function MoneyField({ id, label, value, onChange, hint, error, placeholder }: FieldProps) {
  const preview = rupeePreview(value);
  return (
    <FormField
      id={id}
      label={label}
      error={error}
      hint={preview ? (<><span className="font-medium tabular-nums">{preview}</span>{hint ? <> · {hint}</> : null}</>) : hint}
    >
      <Input id={id} inputMode="decimal" autoComplete="off" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

export function NumberField({ id, label, value, onChange, hint, error, placeholder }: FieldProps) {
  return (
    <FormField id={id} label={label} error={error} hint={hint}>
      <Input id={id} inputMode="decimal" autoComplete="off" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

export function SelectField<T extends string>({ id, label, value, onChange, options, hint }: {
  id: string;
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  hint?: ReactNode;
}) {
  return (
    <FormField id={id} label={label} hint={hint}>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="min-h-11 w-full rounded-xl border border-border-strong bg-surface-raised px-3 py-2.5 text-sm text-foreground"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </FormField>
  );
}

/** Radio group styled as buttons; native radios keep keyboard behaviour. */
export function ChoiceGroup<T extends string>({ name, legend, value, onChange, options }: {
  name: string;
  legend: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-foreground">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-11 cursor-pointer items-center rounded-lg border px-3 text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
              value === o.value
                ? "border-accent-solid bg-accent-solid text-white"
                : "border-border-strong bg-surface text-foreground"
            }`}
          >
            <input type="radio" className="sr-only" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function CheckboxField({ id, label, checked, onChange }: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label htmlFor={id} className="flex min-h-11 items-center gap-2 text-sm text-foreground">
      <input id={id} type="checkbox" className="h-4 w-4" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/** Progressive disclosure for optional inputs. */
export function Disclosure({ title, children, onOpen }: { title: string; children: ReactNode; onOpen?: () => void }) {
  return (
    <details className="rounded-xl border border-border bg-surface" onToggle={(e) => { if (e.currentTarget.open) onOpen?.(); }}>
      <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold text-foreground">{title}</summary>
      <div className="space-y-4 border-t border-border p-4">{children}</div>
    </details>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-2 sm:gap-3">{children}</dl>;
}

export function Stat({ label, value, helper, tone = "neutral" }: {
  label: string;
  value: string;
  helper?: ReactNode;
  tone?: "neutral" | "positive" | "negative";
}) {
  const color = tone === "positive" ? "text-positive" : tone === "negative" ? "text-negative" : "text-foreground";
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface p-3 sm:p-4">
      <dt className="text-xs font-medium text-foreground-secondary">{label}</dt>
      <dd className={`mt-1 break-words font-mono text-base font-semibold sm:text-xl tabular-nums ${color}`}>{value}</dd>
      {helper ? <dd className="mt-1 text-xs text-foreground-muted">{helper}</dd> : null}
    </div>
  );
}

export type CompareRow = { label: string; values: string[] };

/** Accessible comparison table that fits 360px screens with up to three value columns. */
export function CompareTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: CompareRow[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-left text-xs sm:text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-surface-subtle text-foreground-secondary">
          <tr>
            <th scope="col" className="px-2 py-2 sm:px-3"><span className="sr-only">Item</span></th>
            {columns.map((c) => (
              <th key={c} scope="col" className="px-2 py-2 text-right font-semibold sm:px-3">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-border">
              <th scope="row" className="px-2 py-2 font-medium text-foreground sm:px-3">{row.label}</th>
              {row.values.map((v, i) => (
                <td key={`${row.label}-${columns[i]}`} className="px-2 py-2 text-right tabular-nums text-foreground sm:px-3">{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type Bar = { label: string; value: number; display?: string };

/** Proportional horizontal bars. Every value is also printed, so colour is never the only cue. */
export function BarList({ title, bars }: { title: string; bars: Bar[] }) {
  const max = Math.max(1, ...bars.map((b) => Math.abs(b.value)));
  return (
    <figure className="rounded-xl border border-border bg-surface p-4">
      <figcaption className="text-sm font-semibold text-foreground">{title}</figcaption>
      <ul className="mt-3 space-y-3">
        {bars.map((bar) => (
          <li key={bar.label}>
            <div className="flex flex-wrap justify-between gap-x-3 text-xs sm:text-sm">
              <span className="text-foreground-secondary">{bar.label}</span>
              <span className="font-medium tabular-nums text-foreground">{bar.display ?? formatInr(bar.value)}</span>
            </div>
            <div aria-hidden className="mt-1 h-2 rounded-full bg-surface-subtle">
              <div
                className={`h-2 rounded-full ${bar.value < 0 ? "bg-negative" : "bg-accent-solid"}`}
                style={{ width: `${(Math.abs(bar.value) / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}
