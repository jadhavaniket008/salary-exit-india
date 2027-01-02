"use client";

import { useState } from "react";
import { WorksheetActions } from "@/components/salary-updates/WorksheetActions";
import { CheckboxField, ChoiceGroup, MoneyField, SelectField } from "@/components/tools/fields";
import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { formatInr } from "@/lib/format-inr";
import { parseAmount } from "@/lib/financial/money";
import {
  buildForm124Text,
  HRA_50_PERCENT_CITIES,
  LANDLORD_PAN_RENT_THRESHOLD,
  landlordPanRequired,
  NEW_REGIME_ALLOWED,
  NEW_REGIME_NOT_ALLOWED,
  NO_PAN_NOTE,
  OLD_REGIME_CLAIMS,
  type ClaimId,
} from "@/lib/financial/job-switch/form124";
import type { TaxRegime } from "@/types/salary";

const TOOL = "form-124";

export function Form124Checklist() {
  const [regime, setRegime] = useState<TaxRegime>("old");
  const [claims, setClaims] = useState<ClaimId[]>([]);
  const [ready, setReady] = useState<string[]>([]);
  const [rent, setRent] = useState("");
  const [city, setCity] = useState("");
  const [isExample, setIsExample] = useState(false);

  const parsedRent = rent.trim() === "" ? null : parseAmount(rent, { label: "Annual rent" });
  const annualRent = parsedRent?.ok ? parsedRent.value : null;
  const rentError = parsedRent && !parsedRent.ok ? parsedRent.error : undefined;
  const started = () => trackEvent("calculator_started", { tool: TOOL }, { once: true });
  const text = buildForm124Text({ regime, claims, ready, annualRent, city });

  const reset = () => {
    setRegime("old");
    setClaims([]);
    setReady([]);
    setRent("");
    setCity("");
    setIsExample(false);
  };

  return (
    <section aria-labelledby="checklist-heading" className="space-y-4">
      <div>
        <h2 id="checklist-heading" className="text-lg font-semibold text-foreground">Build your checklist</h2>
        <p className="mt-1 text-sm text-foreground-secondary">
          Not the official form. Nothing is saved or uploaded. {NO_PAN_NOTE}
        </p>
      </div>

      <ChoiceGroup<TaxRegime>
        name="proof-regime"
        legend="Regime your payroll is using"
        value={regime}
        onChange={(value) => {
          started();
          setRegime(value);
        }}
        options={[
          { value: "old", label: "Old regime" },
          { value: "new", label: "New regime" },
        ]}
      />

      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className="min-h-11"
          onClick={() => {
            setRegime("old");
            setClaims(["hra", "section123", "health"]);
            setReady([]);
            setRent("240000");
            setCity("Pune");
            setIsExample(true);
            trackEvent("scenario_loaded", { tool: TOOL, scenario_id: "example" });
          }}
        >
          Load example
        </Button>
        <Button variant="ghost" className="min-h-11" onClick={reset}>Reset</Button>
      </div>
      {isExample ? <p className="text-sm font-medium text-foreground-secondary">Illustrative example — change anything.</p> : null}

      {regime === "new" ? (
        <div className="space-y-4 rounded-xl border border-border bg-surface p-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">The new regime does not allow</h3>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              {NEW_REGIME_NOT_ALLOWED.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Still allowed</h3>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              {NEW_REGIME_ALLOWED.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </div>
        </div>
      ) : (
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-foreground">Select what you plan to claim</legend>
          {OLD_REGIME_CLAIMS.map((claim) => {
            const selected = claims.includes(claim.id);
            return (
              <div key={claim.id} className="rounded-xl border border-border bg-surface px-4 py-1">
                <CheckboxField
                  id={`claim-${claim.id}`}
                  label={claim.label}
                  checked={selected}
                  onChange={(checked) => {
                    started();
                    setClaims(checked ? [...claims, claim.id] : claims.filter((c) => c !== claim.id));
                  }}
                />
                {selected ? (
                  <div className="space-y-3 border-t border-border py-3">
                    <p className="text-sm text-foreground-secondary">{claim.limit}</p>
                    <div>
                      <p className="text-xs font-medium text-foreground-secondary">Tick what you have ready</p>
                      {claim.evidence.map((item, i) => {
                        const key = `${claim.id}:${i}`;
                        return (
                          <CheckboxField
                            key={key}
                            id={`evidence-${claim.id}-${i}`}
                            label={item}
                            checked={ready.includes(key)}
                            onChange={(checked) => setReady(checked ? [...ready, key] : ready.filter((r) => r !== key))}
                          />
                        );
                      })}
                    </div>
                    {claim.id === "hra" ? (
                      <div className="space-y-3">
                        <SelectField<string>
                          id="hra-city"
                          label="City of the rented home"
                          value={city}
                          onChange={setCity}
                          options={[
                            { value: "", label: "Choose a city" },
                            ...HRA_50_PERCENT_CITIES.map((c) => ({ value: c, label: `${c} (50%)` })),
                            { value: "other", label: "Any other place (40%)" },
                          ]}
                        />
                        <MoneyField id="annual-rent" label="Rent for the whole Tax Year" value={rent} error={rentError}
                          onChange={setRent} />
                        <p className="text-sm font-medium text-foreground" aria-live="polite">
                          {annualRent === null
                            ? `Landlord’s PAN is needed if rent for the year is above ${formatInr(LANDLORD_PAN_RENT_THRESHOLD)}.`
                            : landlordPanRequired(annualRent)
                              ? "Landlord’s PAN is needed. Write it on the official form, not here."
                              : "Landlord’s PAN is not required at this rent. Name, address and relationship are still asked."}
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </fieldset>
      )}

      <WorksheetActions text={text} filename="salaryexit-form-124-checklist.txt" tool={TOOL} />
    </section>
  );
}
