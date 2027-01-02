"use client";

import { useEffect, useMemo, useState } from "react";
import { PrintableReport } from "@/components/reports/PrintableReport";
import { ReportDocument } from "@/components/reports/ReportDocument";
import {
  CheckboxField,
  ChoiceGroup,
  CompareTable,
  Disclosure,
  MoneyField,
  NumberField,
  SelectField,
  Stat,
  StatGrid,
} from "@/components/tools/fields";
import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { formatPercent, formatSignedInr, parseAmount } from "@/lib/financial/money";
import {
  analyseNegotiation,
  MAX_VARIABLE_PERCENT,
  NEGOTIATION_EXAMPLE_INPUT,
  type NegotiationField,
  type NegotiationInput,
  type NegotiationPfMode,
  type NegotiationResult,
  type PackageSnapshot,
} from "@/lib/financial/negotiation/analysis";
import { buildNegotiationTemplates, type NegotiationTemplates } from "@/lib/financial/negotiation/templates";
import { formatInr } from "@/lib/format-inr";
import { CalculatorShare } from "@/components/sharing/CalculatorShare";
import { negotiationCards } from "@/lib/sharing/calculator-cards";
import { ROUTES } from "@/lib/routes";
import { buildNegotiationPackReport } from "@/lib/reports/builders";
import type { TaxRegime } from "@/types/salary";
import { CopyButton } from "./CopyButton";

const TOOL = "salary-negotiation";

type Form = {
  currentCtc: string;
  proposedCtc: string;
  desiredCtc: string;
  targetMonthlyTakeHome: string;
  regime: TaxRegime;
  currentVariablePercent: string;
  proposedVariablePercent: string;
  basicSharePercent: string;
  pfMode: NegotiationPfMode;
  professionalTax: string;
  variablePayoutPercent: string;
  joiningBonus: string;
  relocationExpenses: string;
  noticeDays: string;
  competingOfferCtc: string;
  mentionCompetingOffer: boolean;
  mentionCurrentCtc: boolean;
};

const BLANK: Form = {
  currentCtc: "",
  proposedCtc: "",
  desiredCtc: "",
  targetMonthlyTakeHome: "",
  regime: "new",
  currentVariablePercent: "0",
  proposedVariablePercent: "0",
  basicSharePercent: "40",
  pfMode: "statutory-ceiling",
  professionalTax: "2500",
  variablePayoutPercent: "100",
  joiningBonus: "",
  relocationExpenses: "",
  noticeDays: "",
  competingOfferCtc: "",
  mentionCompetingOffer: false,
  mentionCurrentCtc: false,
};

const EXAMPLE: Form = {
  ...BLANK,
  currentCtc: String(NEGOTIATION_EXAMPLE_INPUT.currentCtc),
  proposedCtc: String(NEGOTIATION_EXAMPLE_INPUT.proposedCtc),
  desiredCtc: String(NEGOTIATION_EXAMPLE_INPUT.desiredCtc),
  currentVariablePercent: String(NEGOTIATION_EXAMPLE_INPUT.currentVariablePercent),
  proposedVariablePercent: String(NEGOTIATION_EXAMPLE_INPUT.proposedVariablePercent),
  relocationExpenses: String(NEGOTIATION_EXAMPLE_INPUT.relocationExpenses),
  noticeDays: "60",
};

type Errors = Partial<Record<NegotiationField | "noticeDays", string>>;

function parseForm(form: Form): { input: NegotiationInput | null; noticeDays: number | null; errors: Errors } {
  const errors: Errors = {};
  const read = (
    key: NegotiationField | "noticeDays",
    raw: string,
    label: string,
    options: { fallback?: number; max?: number } = {}
  ): number => {
    const parsed = parseAmount(raw, { label, ...options });
    if (parsed.ok) return parsed.value;
    errors[key] = parsed.error;
    return 0;
  };
  const optional = (key: NegotiationField | "noticeDays", raw: string, label: string, max?: number) =>
    raw.trim() === "" ? null : read(key, raw, label, { max });

  // Blank required fields are a prompt to continue, not an error.
  const incomplete =
    form.currentCtc.trim() === "" ||
    form.proposedCtc.trim() === "" ||
    (form.desiredCtc.trim() === "" && form.targetMonthlyTakeHome.trim() === "");

  const input: NegotiationInput = {
    currentCtc: read("currentCtc", form.currentCtc, "Current CTC", { fallback: 0 }),
    proposedCtc: read("proposedCtc", form.proposedCtc, "Offered CTC", { fallback: 0 }),
    desiredCtc: optional("desiredCtc", form.desiredCtc, "Desired CTC"),
    targetMonthlyTakeHome: optional("targetMonthlyTakeHome", form.targetMonthlyTakeHome, "Target monthly take-home"),
    regime: form.regime,
    pfMode: form.pfMode,
    currentVariablePercent: read("currentVariablePercent", form.currentVariablePercent, "Current variable share", {
      fallback: 0,
      max: MAX_VARIABLE_PERCENT,
    }),
    proposedVariablePercent: read("proposedVariablePercent", form.proposedVariablePercent, "Offered variable share", {
      fallback: 0,
      max: MAX_VARIABLE_PERCENT,
    }),
    basicSharePercent: read("basicSharePercent", form.basicSharePercent, "Basic share", { fallback: 40, max: 100 }),
    professionalTax: read("professionalTax", form.professionalTax, "Professional tax", { fallback: 2500 }),
    variablePayoutPercent: read("variablePayoutPercent", form.variablePayoutPercent, "Variable payout", {
      fallback: 100,
      max: 200,
    }),
    joiningBonus: read("joiningBonus", form.joiningBonus, "Joining bonus", { fallback: 0 }),
    relocationExpenses: read("relocationExpenses", form.relocationExpenses, "Relocation expenses", { fallback: 0 }),
    competingOfferCtc: optional("competingOfferCtc", form.competingOfferCtc, "Competing offer CTC"),
  };
  const noticeDays = optional("noticeDays", form.noticeDays, "Notice period", 365);

  return { input: incomplete || Object.keys(errors).length > 0 ? null : input, noticeDays, errors };
}

function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function NegotiationClient() {
  const [form, setForm] = useState<Form>(BLANK);
  const parsed = useMemo(() => parseForm(form), [form]);
  const outcome = useMemo(() => (parsed.input ? analyseNegotiation(parsed.input) : null), [parsed]);
  const errors: Errors = { ...parsed.errors, ...(outcome && !outcome.ok ? outcome.errors : {}) };
  const result = outcome?.ok ? outcome.result : null;

  const templates = useMemo(() => {
    if (!result || !parsed.input) return null;
    return buildNegotiationTemplates({
      currentCtc: parsed.input.currentCtc,
      proposedCtc: parsed.input.proposedCtc,
      askCtc: result.ask.ctc,
      proposedVariablePercent: parsed.input.proposedVariablePercent,
      offeredJoiningBonus: parsed.input.joiningBonus,
      suggestedBonusRequest: result.joiningBonus.suggestedRequest,
      relocationExpenses: parsed.input.relocationExpenses,
      noticeDays: parsed.noticeDays,
      competingOfferCtc: parsed.input.competingOfferCtc,
      mentionCompetingOffer: form.mentionCompetingOffer,
      mentionCurrentCtc: form.mentionCurrentCtc,
    });
  }, [result, parsed, form.mentionCompetingOffer, form.mentionCurrentCtc]);

  const hasResult = result !== null;
  useEffect(() => {
    if (hasResult) trackEvent("calculator_use", { tool: TOOL }, { once: true });
  }, [hasResult]);

  const set = <K extends keyof Form>(key: K) => (value: Form[K]) => {
    trackEvent("calculator_started", { tool: TOOL }, { once: true });
    setForm((previous) => ({ ...previous, [key]: value }));
  };
  const advancedOpened = () => trackEvent("advanced_mode_open", { tool: TOOL }, { once: true });

  const money = (key: MoneyKey, label: string, hint?: string) => (
    <MoneyField id={`neg-${key}`} label={label} value={form[key]} onChange={set(key)} error={errors[key]} hint={hint} />
  );
  const number = (key: NumberKey, label: string, hint?: string) => (
    <NumberField id={`neg-${key}`} label={label} value={form[key]} onChange={set(key)} error={errors[key]} hint={hint} />
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className="min-h-11"
          onClick={() => {
            setForm(EXAMPLE);
            trackEvent("scenario_loaded", { tool: TOOL, scenario_id: "example" });
          }}
        >
          Load example (illustrative)
        </Button>
        <Button variant="ghost" className="min-h-11" onClick={() => setForm(BLANK)}>
          Reset
        </Button>
      </div>
      {form === EXAMPLE ? (
        <p role="status" className="text-sm font-medium text-foreground-secondary">
          Illustrative example figures. Replace them with your own.
        </p>
      ) : null}

      <form className="space-y-4" onSubmit={(e) => e.preventDefault()} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          {money("currentCtc", "Current annual CTC")}
          {money("proposedCtc", "Offered annual CTC")}
          {money("desiredCtc", "Desired annual CTC", "Or use a take-home target instead")}
          {money("targetMonthlyTakeHome", "Target monthly take-home (optional)", "Fixed pay only")}
        </div>
        <ChoiceGroup
          name="neg-regime"
          legend="Tax regime"
          value={form.regime}
          onChange={set("regime")}
          options={[
            { value: "new", label: "New regime" },
            { value: "old", label: "Old regime" },
          ]}
        />

        <Disclosure title="Fixed and variable split, PF and Basic" onOpen={advancedOpened}>
          <div className="grid gap-4 sm:grid-cols-2">
            {number("currentVariablePercent", "Current variable pay (% of CTC)")}
            {number("proposedVariablePercent", "Offered variable pay (% of CTC)", "Also applied to your ask")}
            {number("basicSharePercent", "Basic as % of CTC", "Check your salary breakup")}
            <SelectField
              id="neg-pfMode"
              label="Employee PF"
              value={form.pfMode}
              onChange={set("pfMode")}
              options={[
                { value: "statutory-ceiling", label: "On the statutory wage ceiling" },
                { value: "full-basic", label: "On full Basic" },
                { value: "none", label: "No PF" },
              ]}
            />
            {money("professionalTax", "Professional tax a year", "Depends on your state")}
            {number("variablePayoutPercent", "Variable payout assumed (%)", "Affects annual cash only")}
          </div>
        </Disclosure>

        <Disclosure title="Joining bonus, relocation and notice period (optional)" onOpen={advancedOpened}>
          <div className="grid gap-4 sm:grid-cols-2">
            {money("joiningBonus", "Joining bonus offered")}
            {money("relocationExpenses", "Your one-time relocation expenses")}
            {number("noticeDays", "Notice period (days)")}
          </div>
          <CheckboxField
            id="neg-mentionCurrent"
            label="State my current CTC in the email"
            checked={form.mentionCurrentCtc}
            onChange={set("mentionCurrentCtc")}
          />
        </Disclosure>

        <Disclosure title="Another offer you actually hold (optional)" onOpen={advancedOpened}>
          {money("competingOfferCtc", "Other offer annual CTC", "Leave blank if you do not have one")}
          {form.competingOfferCtc.trim() !== "" ? (
            <CheckboxField
              id="neg-mentionCompeting"
              label="Mention this offer in the email"
              checked={form.mentionCompetingOffer}
              onChange={set("mentionCompetingOffer")}
            />
          ) : null}
        </Disclosure>
      </form>

      <div aria-live="polite">
        {result ? (
          <Headline result={result} />
        ) : (
          <p className="rounded-xl border border-border bg-surface p-4 text-sm text-foreground-secondary">
            {Object.keys(errors).length > 0
              ? "Check the highlighted fields, including any inside the optional sections."
              : "Enter your current CTC, the offered CTC and either a desired CTC or a take-home target."}
          </p>
        )}
        {Object.keys(errors).length > 0 ? (
          <ul className="mt-2 list-inside list-disc text-sm text-negative">
            {Object.entries(errors).map(([key, message]) => (
              <li key={key}>{message}</li>
            ))}
          </ul>
        ) : null}
      </div>

      {result && templates && parsed.input ? (
        <>
          <Comparison result={result} />
          <CalculatorShare
            tool="salary-negotiation"
            path={ROUTES.salaryNegotiation}
            cards={negotiationCards({ hikePercent: result.hikePercent.ask })}
          />
          <Drafts templates={templates} />
          <Pack input={parsed.input} result={result} templates={templates} />
        </>
      ) : null}
    </div>
  );
}

type MoneyKey =
  | "currentCtc"
  | "proposedCtc"
  | "desiredCtc"
  | "targetMonthlyTakeHome"
  | "professionalTax"
  | "joiningBonus"
  | "relocationExpenses"
  | "competingOfferCtc";
type NumberKey =
  | "currentVariablePercent"
  | "proposedVariablePercent"
  | "basicSharePercent"
  | "variablePayoutPercent"
  | "noticeDays";

function Headline({ result }: { result: NegotiationResult }) {
  const { ask, proposed, monthly, hikePercent, joiningBonus } = result;
  const payback = joiningBonus.relocationPaybackMonths;
  return (
    <section aria-labelledby="neg-result-heading" className="space-y-3">
      <h2 id="neg-result-heading" className="text-lg font-semibold text-foreground">Your numbers (estimate)</h2>
      <StatGrid>
        <Stat
          label="CTC to ask for"
          value={formatInr(ask.ctc)}
          helper={`${result.askSource === "desired" ? "Your desired CTC" : "Derived from your take-home target"} · ${formatPercent(hikePercent.ask, 1)} against current CTC`}
        />
        <Stat
          label="Monthly take-home at your ask"
          value={formatInr(ask.monthlyTakeHome)}
          helper={`${formatSignedInr(monthly.askVsCurrent)} a month against today`}
          tone="positive"
        />
        <Stat
          label="Monthly take-home at the offer"
          value={formatInr(proposed.monthlyTakeHome)}
          helper={`${formatSignedInr(monthly.proposedVsCurrent)} against today; your ask adds ${formatSignedInr(monthly.askVsProposed)}`}
        />
        <Stat
          label="Break-even CTC"
          value={result.breakEvenCtc === null ? "Out of range" : formatInr(result.breakEvenCtc)}
          helper="Matches today’s monthly take-home in the offered split"
        />
        {result.requiredCtcForTarget !== null ? (
          <Stat
            label="CTC needed for your take-home target"
            value={formatInr(result.requiredCtcForTarget)}
            helper={
              result.targetMet
                ? `The offer ${result.targetMet.proposed ? "meets" : "does not meet"} the target`
                : undefined
            }
          />
        ) : null}
        <Stat
          label="Relocation payback"
          value={payback === null ? "Not recovered" : payback === 0 ? "Nothing to recover" : `${payback} months`}
          helper="Extra take-home at the offer, after the offered joining bonus net of tax"
        />
      </StatGrid>
      {result.notes.map((note) => (
        <p key={note} className="rounded-lg border border-border bg-warning-bg p-3 text-sm text-warning">{note}</p>
      ))}
      <p className="text-xs text-foreground-muted">
        Tax Year 2026–27 estimate. Monthly figures cover fixed pay only; variable pay is not guaranteed.
      </p>
    </section>
  );
}

function snapshotRows(snapshots: PackageSnapshot[]) {
  const row = (label: string, pick: (s: PackageSnapshot) => string) => ({ label, values: snapshots.map(pick) });
  return [
    row("Annual CTC", (s) => formatInr(s.ctc)),
    row("Fixed cash salary", (s) => formatInr(s.fixedGross)),
    row("Target variable", (s) => formatInr(s.variableTarget)),
    row("Monthly take-home", (s) => formatInr(s.monthlyTakeHome)),
    row("Annual cash", (s) => formatInr(s.annualCash)),
  ];
}

function Comparison({ result }: { result: NegotiationResult }) {
  const columns = ["Current", "Offer", "Your ask", ...(result.competing ? ["Other offer"] : [])];
  const snapshots = [result.current, result.proposed, result.ask, ...(result.competing ? [result.competing] : [])];
  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">Counter-offer comparison</h2>
        <CompareTable caption="Current, offered and requested packages" columns={columns} rows={snapshotRows(snapshots)} />
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">Same offered CTC, different fixed pay</h2>
        <p className="text-sm text-foreground-secondary">
          Useful if the employer cannot raise CTC but can change the mix.
        </p>
        <CompareTable
          caption="Offered CTC with different variable shares"
          columns={result.fixedScenarios.map((s) => s.label)}
          rows={snapshotRows(result.fixedScenarios.map((s) => s.snapshot))}
        />
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">Alternative structures to propose</h2>
        <ul className="space-y-3">
          {result.alternatives.map((alternative) => (
            <li key={alternative.id} className="rounded-xl border border-border bg-surface p-4">
              <h3 className="text-sm font-semibold text-foreground">{alternative.label}</h3>
              <p className="text-sm text-foreground-secondary">{alternative.description}</p>
              <dl className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                {[
                  ["Annual CTC", alternative.ctc],
                  ["Joining bonus (before tax)", alternative.joiningBonus],
                  ["Monthly take-home", alternative.monthlyTakeHome],
                  ["First-year cash", alternative.firstYearCash],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3">
                    <dt className="text-foreground-secondary">{label}</dt>
                    <dd className="font-medium tabular-nums text-foreground">{formatInr(Number(value))}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Letter({ title, body, copyLabel }: { title: string; body: string; copyLabel: string }) {
  return (
    <section className="space-y-2 rounded-xl border border-border bg-surface p-4">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="whitespace-pre-wrap break-words rounded-lg bg-surface-subtle p-3 text-sm text-foreground">{body}</p>
      <CopyButton value={body} label={copyLabel} />
    </section>
  );
}

function ListBlock({ title, items, copyLabel }: { title: string; items: string[]; copyLabel: string }) {
  return (
    <section className="space-y-2 rounded-xl border border-border bg-surface p-4">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <CopyButton value={items.map((item) => `- ${item}`).join("\n")} label={copyLabel} />
    </section>
  );
}

function Drafts({ templates }: { templates: NegotiationTemplates }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-foreground">Drafts and checklists</h2>
      <p className="text-sm text-foreground-secondary">
        Read every draft and replace the [bracketed] parts before sending. Send only what is true for you.
      </p>
      <Letter title="Negotiation email" body={templates.negotiationEmail} copyLabel="email" />
      <Letter title="Follow-up message" body={templates.followUp} copyLabel="follow-up" />
      <Letter title="Joining bonus request" body={templates.joiningBonusRequest} copyLabel="bonus request" />
      <ListBlock title="HR conversation checklist" items={templates.hrChecklist} copyLabel="checklist" />
      <ListBlock title="Salary structure clarification questions" items={templates.structureQuestions} copyLabel="questions" />
    </section>
  );
}

function Pack({ input, result, templates }: { input: NegotiationInput; result: NegotiationResult; templates: NegotiationTemplates }) {
  const report = useMemo(
    () => buildNegotiationPackReport({ input, result, templates }, { reportDate: todayIso() }),
    [input, result, templates]
  );
  return (
    <section className="space-y-2">
      <p className="text-sm text-foreground-secondary">
        Printing or saving this pack from your browser is free. A paid downloadable negotiation pack is not yet on sale.
      </p>
      <PrintableReport
        reportType="negotiation-pack"
        tool={TOOL}
        heading="Your negotiation pack"
        onOpen={() => trackEvent("negotiation_pack_preview", { tool: TOOL }, { once: true })}
      >
        <ReportDocument report={report} />
      </PrintableReport>
    </section>
  );
}
