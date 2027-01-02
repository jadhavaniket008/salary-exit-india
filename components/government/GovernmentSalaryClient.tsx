"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { ValidationSummary } from "@/components/calculators";
import { ChoiceGroup, Disclosure } from "@/components/tools/fields";
import { trackEvent } from "@/lib/analytics/events";
import {
  EMPTY_GOV_FORM,
  EMPTY_SCENARIO_FORM,
  EMPTY_UPS_FORM,
  EXAMPLE_GOV_FORM,
  parseGovForm,
  type GovFormValues,
  type ScenarioFormValues,
  type UpsFormValues,
} from "@/lib/financial/government/form";
import { computeGovernmentSalary } from "@/lib/financial/government/salary";
import { ComparePanel, type CompareValues } from "./ComparePanel";
import { MatrixExplorer } from "./MatrixExplorer";
import { PensionPanel } from "./PensionPanel";
import { SalaryInputs } from "./SalaryInputs";
import { SalaryResult } from "./SalaryResult";
import { ScenarioPanel } from "./ScenarioPanel";
import { StatusKey } from "./StatusTag";

const TOOL = "government-salary";

type View = "salary" | "matrix" | "compare" | "pension" | "scenario";

const VIEWS: readonly { value: View; label: string }[] = [
  { value: "salary", label: "Salary" },
  { value: "matrix", label: "Pay matrix" },
  { value: "compare", label: "Compare" },
  { value: "pension", label: "NPS / UPS" },
  { value: "scenario", label: "8th CPC what if" },
];

const EMPTY_COMPARE: CompareValues = { a: { level: "", cell: "1" }, b: { level: "", cell: "1" } };

export function GovernmentSalaryClient() {
  const [view, setView] = useState<View>("salary");
  const [form, setForm] = useState<GovFormValues>(EMPTY_GOV_FORM);
  const [compare, setCompare] = useState<CompareValues>(EMPTY_COMPARE);
  const [ups, setUps] = useState<UpsFormValues>(EMPTY_UPS_FORM);
  const [scenario, setScenario] = useState<ScenarioFormValues>(EMPTY_SCENARIO_FORM);

  const parsed = parseGovForm(form);
  const result = parsed.value ? computeGovernmentSalary(parsed.value) : null;
  const hasResult = result !== null;

  useEffect(() => {
    if (hasResult) trackEvent("calculator_use", { tool: TOOL }, { once: true });
  }, [hasResult]);

  const started = () => trackEvent("calculator_started", { tool: TOOL }, { once: true });
  const update = (patch: Partial<GovFormValues>) => {
    started();
    setForm((current) => ({ ...current, ...patch }));
  };
  const onLevelsCompared = useCallback(() => trackEvent("scenario_compared", { tool: TOOL, mode: "levels" }, { once: true }), []);
  const onFitmentCompared = useCallback(() => trackEvent("scenario_compared", { tool: TOOL, mode: "fitment" }, { once: true }), []);

  const changeView = (next: View) => {
    setView(next);
    if (next === "compare" && !compare.a.level && form.level) {
      setCompare({ ...compare, a: { level: form.level, cell: form.paySource === "matrix" ? form.cell : "1" } });
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="rounded-xl border border-border-strong bg-surface-subtle p-3 text-sm text-foreground">
          <strong>Not a government website.</strong> SalaryExit is not affiliated with or endorsed by any government body or
          Pay Commission. Your pay slip and official orders decide what you are paid.
        </p>
        <Disclosure title="What is official, announced, proposed or hypothetical">
          <StatusKey />
        </Disclosure>
      </div>

      <ChoiceGroup name="gov-view" legend="What do you want to see?" value={view} onChange={changeView} options={VIEWS} />

      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className="min-h-11"
          onClick={() => {
            setForm(EXAMPLE_GOV_FORM);
            setCompare({ a: { level: "6", cell: "1" }, b: { level: "7", cell: "1" } });
            trackEvent("scenario_loaded", { tool: TOOL, scenario_id: "level-6-entry" });
          }}
        >
          Load example
        </Button>
        <Button
          variant="secondary"
          className="min-h-11"
          onClick={() => {
            setForm(EMPTY_GOV_FORM);
            setCompare(EMPTY_COMPARE);
            setUps(EMPTY_UPS_FORM);
            setScenario(EMPTY_SCENARIO_FORM);
          }}
        >
          Reset
        </Button>
      </div>

      {view === "salary" ? (
        <>
          {form === EXAMPLE_GOV_FORM ? (
            <p className="text-sm text-foreground-secondary">Illustrative example: entry pay of Level 6 in an X city. Edit it to match your pay slip.</p>
          ) : null}
          <ValidationSummary messages={Object.values(parsed.errors).filter((m): m is string => Boolean(m))} />
          <SalaryInputs
            form={form}
            errors={parsed.errors}
            update={update}
            onAdvancedOpen={(mode) => trackEvent("advanced_mode_open", { tool: TOOL, mode }, { once: true })}
          />
          {parsed.value && result ? (
            <SalaryResult input={parsed.value} result={result} usesMatrix={form.paySource === "matrix"} illustrative={form === EXAMPLE_GOV_FORM} />
          ) : (
            <p className="rounded-xl border border-border bg-surface p-4 text-sm text-foreground-secondary">
              Choose your pay level{form.paySource === "custom" ? " and enter your basic pay" : ""} to see your estimated take-home.
            </p>
          )}
        </>
      ) : null}

      {view === "matrix" ? (
        <MatrixExplorer
          initialLevel={form.level || "1"}
          onUse={(level, cell) => {
            update({ level, cell: String(cell), paySource: "matrix" });
            setView("salary");
          }}
        />
      ) : null}

      {view === "compare" ? (
        <ComparePanel
          form={form}
          values={compare}
          onChange={(next) => {
            started();
            setCompare(next);
          }}
          onCompared={onLevelsCompared}
        />
      ) : null}

      {view === "pension" ? (
        <PensionPanel
          salary={result}
          values={ups}
          onChange={(next) => {
            started();
            setUps(next);
          }}
        />
      ) : null}

      {view === "scenario" ? (
        <ScenarioPanel
          input={parsed.value}
          values={scenario}
          onChange={(next) => {
            started();
            setScenario(next);
          }}
          onCompared={onFitmentCompared}
        />
      ) : null}
    </div>
  );
}
