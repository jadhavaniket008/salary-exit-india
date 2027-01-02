"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EstimateBadge } from "@/components/calculators/EstimateBadge";
import { ShareResultPanel } from "@/components/sharing/ShareResultPanel";
import { ChoiceGroup, CompareTable, Disclosure, MoneyField, NumberField } from "@/components/tools/fields";
import { Button } from "@/components/ui";
import { useQueryParam } from "@/hooks/useQueryParam";
import { trackEvent } from "@/lib/analytics/events";
import { formatInr } from "@/lib/format-inr";
import {
  applyEdits,
  CHALLENGE_ASSUMPTIONS,
  CHALLENGE_SCENARIOS,
  challengeShareCard,
  evaluateChallenge,
  explainChallenge,
  getChallenge,
  type ChallengeChoice,
  type ChallengeEdits,
  type ChallengeOption,
  type ChallengeScenario,
  type Winner,
} from "@/lib/financial/relocation/challenges";
import { parseAmount } from "@/lib/financial/money";
import { ROUTES } from "@/lib/routes";

const TOOL = "challenge";
const CHOICES: readonly ChallengeChoice[] = ["a", "b"];

function facts(o: ChallengeOption): [string, string][] {
  const rows: [string, string][] = [["Annual CTC", formatInr(o.annualCtc)]];
  if (o.variableTarget > 0) {
    rows.push(["Variable inside CTC", formatInr(o.variableTarget)], ["Expected payout", `${o.payoutPercent}%`]);
  }
  if (o.joiningBonus > 0) rows.push(["Joining bonus", formatInr(o.joiningBonus)]);
  rows.push(["Rent a month", formatInr(o.monthlyRent)], ["Other costs a month", formatInr(o.monthlyOtherCosts)]);
  rows.push(["Office days a week", String(o.officeDaysPerWeek)]);
  if (o.officeDaysPerWeek > 0) rows.push(["Commute per office day", formatInr(o.commuteCostPerOfficeDay)]);
  return rows;
}

const winnerText = (winner: Winner) =>
  winner === "tie" ? "Both options are level" : `Option ${winner.toUpperCase()} leaves more in year one`;

type EditFields = Record<ChallengeChoice, { rent: string; payout: string }>;

const emptyEdits = (): EditFields => ({ a: { rent: "", payout: "" }, b: { rent: "", payout: "" } });

function ScenarioPlay({ scenario }: { scenario: ChallengeScenario }) {
  const [choice, setChoice] = useState<ChallengeChoice | "">("");
  const [revealed, setRevealed] = useState(false);
  const [fields, setFields] = useState<EditFields>(emptyEdits);

  const errors: Record<string, string> = {};
  const edits: ChallengeEdits = {};
  for (const key of CHOICES) {
    const patch: { monthlyRent?: number; payoutPercent?: number } = {};
    const { rent, payout } = fields[key];
    if (rent.trim() !== "") {
      const parsed = parseAmount(rent, { label: "Rent" });
      if (parsed.ok) patch.monthlyRent = parsed.value;
      else errors[`${key}-rent`] = parsed.error;
    }
    if (payout.trim() !== "") {
      const parsed = parseAmount(payout, { label: "Payout", max: 200 });
      if (parsed.ok) patch.payoutPercent = parsed.value;
      else errors[`${key}-payout`] = parsed.error;
    }
    edits[key] = patch;
  }

  const shown = applyEdits(scenario, edits);
  const original = evaluateChallenge(scenario);
  const result = evaluateChallenge(shown);
  const edited = CHOICES.some((key) => fields[key].rent.trim() !== "" || fields[key].payout.trim() !== "");

  const pick = (value: ChallengeChoice | "") => {
    setChoice(value);
    trackEvent("challenge_started", { tool: TOOL, scenario_id: scenario.id }, { once: true });
  };

  const reveal = () => {
    if (choice === "") return;
    setRevealed(true);
    trackEvent("challenge_answered", { tool: TOOL, scenario_id: scenario.id, choice });
    trackEvent("challenge_result_viewed", { tool: TOOL, scenario_id: scenario.id });
  };

  const setField = (key: ChallengeChoice, field: "rent" | "payout", value: string) =>
    setFields((current) => ({ ...current, [key]: { ...current[key], [field]: value } }));

  const compareHref = scenario.compareWith === "city" ? ROUTES.salaryCityComparison : ROUTES.salaryHikeCalculator;

  return (
    <div className="space-y-6">
      <section aria-labelledby="scenario-title" className="space-y-3">
        <h2 id="scenario-title" className="text-xl font-semibold text-foreground">{scenario.title}</h2>
        <p className="text-sm text-foreground-secondary">{scenario.story}</p>
        <p className="text-xs font-medium text-foreground-secondary">Illustrative: every figure is fictional.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {CHOICES.map((key) => (
            <div key={key} className="min-w-0 rounded-xl border border-border bg-surface p-4">
              <h3 className="text-sm font-semibold text-foreground">Option {key.toUpperCase()}: {scenario[key].label}</h3>
              <dl className="mt-2 space-y-1 text-sm">
                {facts(scenario[key]).map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3">
                    <dt className="text-foreground-secondary">{label}</dt>
                    <dd className="text-right font-medium tabular-nums text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      {!revealed ? (
        <div className="space-y-3">
          <ChoiceGroup<ChallengeChoice | "">
            name={`answer-${scenario.id}`}
            legend="Which leaves more money after tax and costs in year one?"
            value={choice}
            onChange={pick}
            options={[
              { value: "a", label: "Option A" },
              { value: "b", label: "Option B" },
            ]}
          />
          <Button className="min-h-11" disabled={choice === ""} onClick={reveal}>
            Reveal the answer
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          <div aria-live="polite" className="rounded-xl border border-border bg-surface p-4">
            <EstimateBadge />
            <p className="mt-2 text-sm text-foreground-secondary">
              You picked option {choice.toUpperCase()}.{" "}
              {original.winner === "tie" ? "It is a tie." : original.winner === choice ? "That matches the calculation." : "The calculation says otherwise."}
            </p>
            <p className="mt-1 text-lg font-semibold text-foreground">{winnerText(original.winner)}</p>
            {original.winner !== "tie" ? (
              <p className="font-mono text-2xl font-semibold tabular-nums text-positive">by {formatInr(original.difference)}</p>
            ) : null}
            {edited ? (
              <p className="mt-2 text-sm font-medium text-foreground">
                With your changes: {winnerText(result.winner).toLowerCase()}
                {result.winner === "tie" ? "." : ` by ${formatInr(result.difference)}.`}
              </p>
            ) : null}
          </div>

          <CompareTable
            caption={edited ? "Calculation with your changes" : "Calculation"}
            columns={["Option A", "Option B"]}
            rows={[
              { label: "Monthly take-home", values: [formatInr(result.a.monthlyTakeHome), formatInr(result.b.monthlyTakeHome)] },
              { label: "Monthly costs", values: [formatInr(result.a.monthlyCosts), formatInr(result.b.monthlyCosts)] },
              { label: "Monthly surplus", values: [formatInr(result.a.monthlySurplus), formatInr(result.b.monthlySurplus)] },
              { label: "Variable after tax", values: [formatInr(result.a.variableNet), formatInr(result.b.variableNet)] },
              { label: "Bonus after tax", values: [formatInr(result.a.bonusNet), formatInr(result.b.bonusNet)] },
              { label: "Year-one surplus", values: [formatInr(result.a.yearOne), formatInr(result.b.yearOne)] },
              { label: "Later-year surplus", values: [formatInr(result.a.laterYear), formatInr(result.b.laterYear)] },
            ]}
          />

          <ul className="space-y-2 text-sm text-foreground-secondary">
            {explainChallenge(shown).map((line) => <li key={line}>{line}</li>)}
          </ul>

          <fieldset className="space-y-4 rounded-xl border border-border bg-surface p-4">
            <legend className="px-1 text-sm font-semibold text-foreground">Change the key numbers</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {CHOICES.map((key) => (
                <div key={key} className="space-y-4">
                  <MoneyField
                    id={`${key}-rent`}
                    label={`Option ${key.toUpperCase()} rent a month`}
                    value={fields[key].rent}
                    placeholder={String(scenario[key].monthlyRent)}
                    error={errors[`${key}-rent`]}
                    onChange={(value) => setField(key, "rent", value)}
                  />
                  {scenario[key].variableTarget > 0 ? (
                    <NumberField
                      id={`${key}-payout`}
                      label={`Option ${key.toUpperCase()} variable payout, %`}
                      value={fields[key].payout}
                      placeholder={String(scenario[key].payoutPercent)}
                      error={errors[`${key}-payout`]}
                      onChange={(value) => setField(key, "payout", value)}
                    />
                  ) : null}
                </div>
              ))}
            </div>
            <Button variant="secondary" className="min-h-11" onClick={() => setFields(emptyEdits())}>
              Reset numbers
            </Button>
          </fieldset>

          <Disclosure title="All assumptions">
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              {CHALLENGE_ASSUMPTIONS.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </Disclosure>

          <ShareResultPanel tool="challenge" path={ROUTES.challenge} scenarioId={scenario.id} card={challengeShareCard(scenario)} />
          <p className="text-xs text-foreground-muted">The link opens the original puzzle. Your answer and changes are not shared.</p>

          <div className="flex flex-wrap items-center gap-3">
            <Link href={compareHref} className="inline-flex min-h-11 items-center rounded-lg bg-accent-solid px-4 text-sm font-medium text-white hover:bg-accent-solid-hover">
              Compare your own situation
            </Link>
            <Button
              variant="secondary"
              className="min-h-11"
              onClick={() => {
                setChoice("");
                setRevealed(false);
                setFields(emptyEdits());
              }}
            >
              Try again
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ChallengeClient() {
  const requested = useQueryParam("scenario");
  const [picked, setPicked] = useState<string | null>(null);
  const scenario = getChallenge(picked ?? requested) ?? CHALLENGE_SCENARIOS[0];
  const unknownLink = picked === null && requested !== "" && getChallenge(requested) === null;
  // A linked or picked scenario counts as loaded; the default one on a plain visit does not.
  const chosenId = getChallenge(picked ?? requested)?.id;
  useEffect(() => {
    if (chosenId) trackEvent("scenario_loaded", { tool: TOOL, scenario_id: chosenId });
  }, [chosenId]);

  return (
    <div className="space-y-6">
      <ChoiceGroup
        name="challenge-scenario"
        legend="Choose a challenge"
        value={scenario.id}
        onChange={setPicked}
        options={CHALLENGE_SCENARIOS.map((s, index) => ({ value: s.id, label: `${index + 1}. ${s.title}` }))}
      />
      {unknownLink ? (
        <p role="status" className="text-sm text-foreground-secondary">
          That challenge link is not recognised, so the first challenge is shown.
        </p>
      ) : null}
      <ScenarioPlay key={scenario.id} scenario={scenario} />
    </div>
  );
}
