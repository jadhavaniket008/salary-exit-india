"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button, FormField, Input } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import type { FormValues } from "@/lib/financial/regulatory/form";

/** Small shared pieces for the regulatory tools. */

/**
 * Form state with “Load example”, “Reset” and the two usage events.
 * `tool` is a category id; no entered value is ever sent anywhere.
 */
export function useToolForm(tool: string, empty: FormValues, example: FormValues) {
  const [values, setValues] = useState<FormValues>(empty);
  const [touched, setTouched] = useState(false);

  const set = (key: string) => (value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setTouched(true);
    trackEvent("calculator_started", { tool }, { once: true });
  };
  const loadExample = () => {
    setValues(example);
    setTouched(true);
    trackEvent("scenario_loaded", { tool, scenario_id: "example" });
  };
  const reset = () => {
    setValues(empty);
    setTouched(false);
  };
  /** Show a field error only once something is typed in that field. */
  const shown = (errors: Record<string, string>, key: string) =>
    (values[key] ?? "").trim() !== "" ? errors[key] : undefined;

  // True only while the loaded example is completely unedited.
  const isExample = values === example;

  return { values, set, loadExample, reset, shown, touched, isExample };
}

/** Records one event per page load once a result exists after interaction. */
export function useResultEvent(
  tool: string,
  ready: boolean,
  name: "calculator_use" | "scenario_compared" = "calculator_use"
) {
  useEffect(() => {
    if (ready) trackEvent(name, { tool }, { once: true });
  }, [tool, ready, name]);
}

export function FormButtons({ onExample, onReset, isExample = false }: { onExample: () => void; onReset: () => void; isExample?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {isExample ? (
        <p role="status" className="w-full text-sm font-medium text-foreground-secondary">
          Illustrative example figures. Replace them with your own.
        </p>
      ) : null}
      <Button variant="secondary" className="min-h-11" onClick={onExample}>
        Load example
      </Button>
      <Button variant="ghost" className="min-h-11" onClick={onReset}>
        Reset
      </Button>
    </div>
  );
}

export function DateField({ id, label, value, onChange, hint, error }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  error?: string;
}) {
  return (
    <FormField id={id} label={label} hint={hint} error={error}>
      <Input id={id} type="date" className="min-h-11" value={value} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

export function Placeholder({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-surface-subtle p-6 text-sm text-foreground-secondary">
      {children}
    </div>
  );
}

export function Note({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div role="note" className="rounded-xl border border-border bg-surface-subtle p-4 text-sm leading-relaxed text-foreground-secondary">
      {title ? <p className="font-semibold text-foreground">{title}</p> : null}
      <div className="space-y-2">{children}</div>
    </div>
  );
}
