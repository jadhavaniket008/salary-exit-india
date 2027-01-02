"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ValidationSummary } from "@/components/calculators/ValidationSummary";
import { ShareResultPanel } from "@/components/sharing/ShareResultPanel";
import { ChoiceGroup, Disclosure, MoneyField, SelectField } from "@/components/tools/fields";
import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { CITY_EXAMPLES, type CityExample, type ComparisonMode } from "@/lib/financial/relocation/examples";
import {
  cityLabel,
  COST_KEYS,
  COST_LABELS,
  EMPTY_COSTS,
  EMPTY_SIDE,
  parseCosts,
  parseDestination,
  parseSide,
  type CostsForm,
  type FieldErrors,
  type SideForm,
} from "@/lib/financial/relocation/form";
import { comparisonShareCards, reverseShareCards } from "@/lib/financial/relocation/share-cards";
import { compareRelocation, requiredPayElsewhere } from "@/lib/financial/relocation/simulator";
import { ROUTES } from "@/lib/routes";
import { ComparisonResults, ReverseResults } from "./CityResults";
import { SideFields } from "./SideFields";

const TOOL = "cityComparison";

const MODE_OPTIONS: readonly { value: ComparisonMode; label: string }[] = [
  { value: "cities", label: "Compare two cities" },
  { value: "offers", label: "Compare two offers" },
  { value: "remote-office", label: "Remote vs office" },
  { value: "reverse", label: "Required CTC" },
];

const TITLES: Record<ComparisonMode, { a: string; b: string; nameA: string; nameB: string }> = {
  cities: { a: "City A: where you are now", b: "City B: where you might move", nameA: "City A", nameB: "City B" },
  offers: { a: "Offer A (or current job)", b: "Offer B", nameA: "Offer A", nameB: "Offer B" },
  "remote-office": { a: "A: remote", b: "B: office or hybrid", nameA: "Remote", nameB: "Office" },
  reverse: { a: "Now: your current pay and costs", b: "Destination: expected costs", nameA: "Now", nameB: "Destination" },
};

type Household = "individual" | "couple" | "family" | "custom";

type State = {
  mode: ComparisonMode;
  a: SideForm;
  b: SideForm;
  costs: CostsForm;
  household: Household;
  /** Kept until Reset, so edited examples never lose the Illustrative label. */
  exampleId: string | null;
};

const INITIAL: State = {
  mode: "cities",
  a: EMPTY_SIDE,
  b: EMPTY_SIDE,
  costs: EMPTY_COSTS,
  household: "individual",
  exampleId: null,
};

function named(errors: FieldErrors, side: string): string[] {
  return Object.values(errors).map((message) => `${side}: ${message}`);
}

export function CityComparisonClient() {
  const [state, setState] = useState<State>(INITIAL);
  const { mode, a, b, costs, household, exampleId } = state;
  const reverse = mode === "reverse";
  const remoteMode = mode === "remote-office";
  const titles = TITLES[mode];

  const update = (patch: Partial<State>) => {
    trackEvent("calculator_started", { tool: TOOL }, { once: true });
    setState((current) => ({ ...current, ...patch }));
  };

  const parsedA = parseSide(remoteMode ? { ...a, work: "remote" } : a);
  const parsedB = reverse ? null : parseSide(b);
  const destination = reverse ? parseDestination(b) : null;
  const parsedCosts = parseCosts(costs);

  const comparison =
    !reverse && parsedA.input && parsedB?.input && parsedCosts.costs
      ? compareRelocation({ a: parsedA.input, b: parsedB.input, costs: parsedCosts.costs })
      : null;
  const reverseResult =
    parsedA.input && destination?.input
      ? requiredPayElsewhere({ current: parsedA.input, destination: destination.input })
      : null;

  const rawNameA = cityLabel(a, titles.nameA);
  const rawNameB = cityLabel(b, titles.nameB);
  const sameName = rawNameA === rawNameB;
  const nameA = sameName ? `${rawNameA} (A)` : rawNameA;
  const nameB = sameName ? `${rawNameB} (B)` : rawNameB;

  const hasResult = Boolean(comparison || reverseResult);
  useEffect(() => {
    if (!hasResult) return;
    trackEvent("calculator_use", { tool: TOOL, mode }, { once: true });
    if (mode !== "reverse") trackEvent("scenario_compared", { tool: TOOL, mode }, { once: true });
  }, [hasResult, mode]);

  const errors = [
    ...named(parsedA.errors, titles.nameA),
    ...named(parsedB?.errors ?? destination?.errors ?? {}, titles.nameB),
    ...(reverse ? [] : named(parsedCosts.errors, "Moving costs")),
  ];

  const loadExample = (example: CityExample) => {
    setState({ ...INITIAL, mode: example.mode, a: example.a, b: example.b, costs: example.costs, exampleId: example.id });
    trackEvent("scenario_loaded", { tool: TOOL, scenario_id: example.id });
  };

  const onAdvancedOpen = () => trackEvent("advanced_mode_open", { tool: TOOL }, { once: true });
  const illustrative = exampleId !== null;
  const cards = comparison
    ? comparisonShareCards(comparison, { mode, illustrative })
    : reverseResult
      ? reverseShareCards(reverseResult, { mode, illustrative })
      : null;

  return (
    <div className="space-y-6">
      <ChoiceGroup name="comparison-mode" legend="What do you want to work out?" value={mode} onChange={(value) => update({ mode: value })} options={MODE_OPTIONS} />

      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">Load example (illustrative, made-up costs)</p>
        <div className="flex flex-wrap gap-2">
          {CITY_EXAMPLES.map((example) => (
            <Button key={example.id} variant="secondary" className="min-h-11" aria-pressed={exampleId === example.id} onClick={() => loadExample(example)}>
              {example.label}
            </Button>
          ))}
          <Button variant="ghost" className="min-h-11" onClick={() => setState(INITIAL)}>
            Reset
          </Button>
        </div>
        {illustrative ? (
          <p role="status" className="text-sm font-medium text-foreground-secondary">
            Illustrative: you started from an example with invented costs, not city averages. Press Reset to start blank with your own.
          </p>
        ) : null}
      </div>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <SideFields
          id="side-a"
          title={titles.a}
          form={a}
          errors={parsedA.errors}
          lockRemote={remoteMode}
          onChange={(patch) => update({ a: { ...a, ...patch } })}
          onAdvancedOpen={onAdvancedOpen}
        />
        <SideFields
          id="side-b"
          title={titles.b}
          form={b}
          errors={parsedB?.errors ?? destination?.errors ?? {}}
          destinationOnly={reverse}
          onChange={(patch) => update({ b: { ...b, ...patch } })}
          onAdvancedOpen={onAdvancedOpen}
        />
      </div>

      <Button variant="secondary" className="min-h-11" onClick={() => update({ b: { ...b, expenses: { ...a.expenses } } })}>
        Copy A’s monthly costs to B
      </Button>

      {reverse ? null : (
        <Disclosure title="Moving costs, joining bonus and household" onOpen={onAdvancedOpen}>
          <p className="text-xs text-foreground-secondary">These apply to moving to B. Leave blank if they do not apply.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {COST_KEYS.map((key) => (
              <MoneyField
                key={key}
                id={`cost-${key}`}
                label={COST_LABELS[key]}
                value={costs[key]}
                error={parsedCosts.errors[key]}
                onChange={(value) => update({ costs: { ...costs, [key]: value } })}
              />
            ))}
            <SelectField<Household>
              id="household"
              label="Household"
              value={household}
              onChange={(value) => update({ household: value })}
              options={[
                { value: "individual", label: "Individual" },
                { value: "couple", label: "Couple" },
                { value: "family", label: "Family" },
                { value: "custom", label: "Custom" },
              ]}
              hint="A label only. It changes no numbers; edit the costs to match your household."
            />
          </div>
        </Disclosure>
      )}

      <ValidationSummary messages={errors} />

      {comparison ? <ComparisonResults result={comparison} nameA={nameA} nameB={nameB} /> : null}
      {reverseResult ? <ReverseResults result={reverseResult} nameA={nameA} nameB={nameB} /> : null}
      {!hasResult && errors.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border-strong p-4 text-sm text-foreground-secondary">
          {reverse
            ? "Enter your current annual CTC and monthly costs, then your expected costs at the destination."
            : "Enter the annual CTC for both sides to see the result. Add monthly costs for a meaningful answer."}
        </p>
      ) : null}

      {cards ? (
        <ShareResultPanel tool="city-comparison" path={ROUTES.salaryCityComparison} card={cards.card} cardWithAmounts={cards.cardWithAmounts} />
      ) : null}

      <nav aria-label="Next steps" className="flex flex-wrap gap-x-4">
        {[
          { href: ROUTES.offerComparisonCalculator, label: "Compare offers in detail" },
          { href: ROUTES.reverseSalaryCalculator, label: "Work out a required CTC" },
          { href: ROUTES.salaryRealityCheck, label: "Run a Salary Reality Check" },
          { href: ROUTES.challenge, label: "Try the salary challenge" },
        ].map((link) => (
          <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-2">
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
