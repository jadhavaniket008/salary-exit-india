"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ValidationSummary } from "@/components/calculators/ValidationSummary";
import { CheckboxField, Stat, StatGrid } from "@/components/tools/fields";
import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { computeWrapped, wrappedSteps } from "@/lib/financial/wrapped/engine";
import {
  emptyForm,
  exampleForm,
  hasPay,
  isExample,
  parseSavedForm,
  parseWrappedForm,
  serializeForm,
  storageKey,
  type WrappedForm,
} from "@/lib/financial/wrapped/form";
import { coverageNote, money } from "@/lib/financial/wrapped/summary";
import { getWrappedYear } from "@/lib/financial/wrapped/years";
import { EntryForm } from "./EntryForm";
import { PrintSummary } from "./PrintSummary";
import { readStored, removeStored, subscribeStored, writeStored } from "./storage";
import { Story } from "./Story";

const TOOL = "salary-wrapped";

export function SalaryWrappedClient({ year }: { year: number }) {
  const config = getWrappedYear(year);
  const key = storageKey(year);
  const [form, setForm] = useState<WrappedForm>(emptyForm);
  const [view, setView] = useState<"entry" | "story">("entry");
  const [step, setStep] = useState(0);
  const [remember, setRemember] = useState(false);
  const [notice, setNotice] = useState("");
  // Remounts the entry form so its "fill all" boxes are cleared with everything else.
  const [generation, setGeneration] = useState(0);
  const hasSaved = useSyncExternalStore(subscribeStored, () => readStored(key) !== null, () => false);
  const entryHeading = useRef<HTMLHeadingElement>(null);
  const openedStory = useRef(false);

  // Writes only, and only after the user has ticked “remember on this device”.
  useEffect(() => {
    if (remember) writeStored(key, serializeForm(form));
  }, [remember, form, key]);

  useEffect(() => {
    if (view === "entry" && openedStory.current) entryHeading.current?.focus();
  }, [view]);

  const { input, errors } = parseWrappedForm(form);
  const messages = Object.values(errors);
  const result = computeWrapped(input);
  const steps = wrappedSteps(input, result);
  const illustrative = isExample(form);
  const ready = hasPay(input) && messages.length === 0;
  const dirty = JSON.stringify(form) !== JSON.stringify(emptyForm());

  const change = (next: WrappedForm) => {
    setNotice("");
    setForm(next);
    trackEvent("calculator_started", { tool: TOOL }, { once: true });
  };

  const replace = (next: WrappedForm) => {
    setForm(next);
    setStep(0);
    setView("entry");
    setGeneration((g) => g + 1);
  };

  const loadExample = () => {
    if (dirty && !illustrative && !window.confirm("Replace your current entries with the example?")) return;
    // Never let the example overwrite a saved copy.
    setRemember(false);
    replace(exampleForm());
    setNotice("Illustrative example loaded. It is not saved on this device.");
    trackEvent("scenario_loaded", { tool: TOOL, scenario_id: "example" });
  };

  const clearAll = () => {
    const question = "Clear all entries and delete any copy saved on this device?";
    if ((dirty || hasSaved) && !window.confirm(question)) return;
    setRemember(false);
    const removed = removeStored(key);
    replace(emptyForm());
    setNotice(removed || !hasSaved ? "All data cleared." : "Entries cleared, but the saved copy could not be deleted.");
  };

  const toggleRemember = (checked: boolean) => {
    if (!checked) {
      setRemember(false);
      removeStored(key);
      setNotice("The saved copy was deleted. Your entries stay until you close the page.");
      return;
    }
    if (!writeStored(key, serializeForm(form))) {
      setNotice("This browser blocks local storage, so nothing was saved.");
      return;
    }
    setRemember(true);
    setNotice("Saved on this device. Anyone using this browser could see it.");
  };

  const loadSaved = () => {
    const saved = parseSavedForm(readStored(key));
    if (!saved) {
      setNotice("The saved copy could not be read. You can delete it.");
      return;
    }
    replace(saved);
    setRemember(true);
    setNotice("Saved entries loaded. Changes will keep being saved on this device.");
  };

  const deleteSaved = () => {
    setRemember(false);
    setNotice(removeStored(key) ? "Saved copy deleted." : "The saved copy could not be deleted.");
  };

  const showStory = () => {
    openedStory.current = true;
    setStep(0);
    setView("story");
    trackEvent("calculator_use", { tool: TOOL, mode: form.mode });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button className="min-h-11" variant="secondary" onClick={loadExample}>
          Load example
        </Button>
        <Button className="min-h-11" variant="secondary" onClick={clearAll}>
          Clear all data
        </Button>
      </div>
      <p role="status" aria-live="polite" className="text-sm text-foreground-secondary">{notice}</p>

      {view === "story" && ready ? (
        <>
          <Story
            config={config}
            input={input}
            result={result}
            steps={steps}
            index={Math.min(step, steps.length - 1)}
            illustrative={illustrative}
            onStep={setStep}
            onEdit={() => setView("entry")}
          />
          <PrintSummary config={config} input={input} result={result} illustrative={illustrative} />
        </>
      ) : (
        <>
          <h2 ref={entryHeading} tabIndex={-1} className="text-lg font-semibold text-foreground">
            Your {year} numbers
          </h2>

          {hasSaved && !remember ? (
            <div className="space-y-2 rounded-xl border border-border bg-surface-subtle p-4">
              <p className="text-sm text-foreground">There is a saved copy of your {year} entries on this device.</p>
              <div className="flex flex-wrap gap-2">
                <Button className="min-h-11" variant="secondary" onClick={loadSaved}>
                  Load saved entries
                </Button>
                <Button className="min-h-11" variant="secondary" onClick={deleteSaved}>
                  Delete saved copy
                </Button>
              </div>
            </div>
          ) : null}

          <EntryForm key={generation} config={config} form={form} errors={errors} onChange={change} />

          <div className="rounded-xl border border-border bg-surface p-4">
            <CheckboxField
              id="wrapped-remember"
              label={hasSaved && !remember ? "Remember on this device (replaces the saved copy)" : "Remember on this device"}
              checked={remember}
              onChange={toggleRemember}
            />
            <p className="text-xs text-foreground-muted">
              Off by default: entries stay in memory and are gone when you close or reload the page. Nothing is uploaded.
            </p>
            {remember ? (
              <Button className="mt-2 min-h-11" variant="secondary" onClick={deleteSaved}>
                Delete saved copy
              </Button>
            ) : null}
          </div>

          <ValidationSummary messages={messages} />

          <div aria-live="polite">
            {hasPay(input) ? (
              <StatGrid>
                <Stat label="Total earnings so far" value={money(result.totalEarnings)} helper={coverageNote(result.grossMonths)} />
                <Stat label="Total take-home so far" value={money(result.totalTakeHome)} helper={coverageNote(result.takeHomeMonths)} />
              </StatGrid>
            ) : (
              <p className="text-sm text-foreground-secondary">
                Enter gross or take-home pay to see your year, or load the example.
              </p>
            )}
          </div>
          <Button className="min-h-11 w-full" disabled={!ready} onClick={showStory}>
            Show my Salary Wrapped {year}
          </Button>
        </>
      )}
    </div>
  );
}
