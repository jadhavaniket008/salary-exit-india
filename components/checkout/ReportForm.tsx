"use client";

import { useState, type FormEvent } from "react";
import { CheckboxField, ChoiceGroup, MoneyField, NumberField, SelectField } from "@/components/tools/fields";
import { Button, FormField, Input } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { parseAmount } from "@/lib/financial/money";
import type { SavedOrder } from "./order-storage";

/**
 * Inputs for a paid report. They live in component state, are sent once with the
 * download request and are not saved anywhere.
 */

type Values = Record<string, string>;
type Line = { id: number; label: string; amount: string };

const REGIME_OPTIONS = [
  { value: "new", label: "New regime" },
  { value: "old", label: "Old regime" },
] as const;

const PF_OPTIONS = [
  { value: "statutory-ceiling", label: "12% of Basic, up to the wage ceiling" },
  { value: "full-basic", label: "12% of full Basic" },
  { value: "none", label: "No PF" },
] as const;

/** Blank optional fields are left out; anything unreadable stops the submit. */
function reader(values: Values, problems: string[]) {
  const amount = (key: string, label: string, required: boolean): number | undefined => {
    const raw = (values[key] ?? "").trim();
    if (!raw) {
      if (required) problems.push(`Enter ${label}.`);
      return undefined;
    }
    const parsed = parseAmount(raw, { label });
    if (!parsed.ok) problems.push(parsed.error);
    return parsed.ok ? parsed.value : undefined;
  };
  return amount;
}

function buildLines(lines: Line[], problems: string[]) {
  return lines
    .filter((line) => line.amount.trim() !== "")
    .map((line) => {
      const parsed = parseAmount(line.amount, { label: line.label || "Amount" });
      if (!parsed.ok) problems.push(parsed.error);
      if (!line.label.trim()) problems.push("Name every line that has an amount.");
      return { label: line.label.trim(), amount: parsed.ok ? parsed.value : 0 };
    });
}

function LineEditor({ legend, idPrefix, lines, onChange }: {
  legend: string;
  idPrefix: string;
  lines: Line[];
  onChange: (lines: Line[]) => void;
}) {
  const update = (id: number, patch: Partial<Line>) =>
    onChange(lines.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-foreground">{legend}</legend>
      {lines.map((line, i) => (
        <div key={line.id} className="grid grid-cols-2 gap-2">
          <FormField id={`${idPrefix}-label-${line.id}`} label={`${legend} ${i + 1} name`}>
            <Input id={`${idPrefix}-label-${line.id}`} autoComplete="off" maxLength={60} value={line.label} onChange={(e) => update(line.id, { label: e.target.value })} />
          </FormField>
          <MoneyField id={`${idPrefix}-amount-${line.id}`} label={`${legend} ${i + 1} amount`} value={line.amount} onChange={(amount) => update(line.id, { amount })} />
        </div>
      ))}
      {lines.length < 30 ? (
        <Button variant="secondary" className="min-h-11" onClick={() => onChange([...lines, { id: lines.length + 1, label: "", amount: "" }])}>
          Add a line to {legend.toLowerCase()}
        </Button>
      ) : null}
    </fieldset>
  );
}

function StructureFields({ values, set }: { values: Values; set: (key: string) => (value: string) => void }) {
  return (
    <>
      <ChoiceGroup name="regime" legend="Tax regime" value={values.regime ?? "new"} onChange={set("regime")} options={REGIME_OPTIONS} />
      <SelectField id="pf-mode" label="Employee PF" value={values.pfMode ?? "statutory-ceiling"} onChange={set("pfMode")} options={PF_OPTIONS} />
      <MoneyField id="professional-tax" label="Professional tax a year (optional)" value={values.professionalTax ?? ""} onChange={set("professionalTax")} />
    </>
  );
}

type Props = {
  order: SavedOrder;
  productId: string;
  remaining: number;
  onGenerated: () => void;
};

export function ReportForm({ order, productId, remaining, onGenerated }: Props) {
  const [values, setValues] = useState<Values>({});
  const [kind, setKind] = useState<"salary" | "payslip">("salary");
  const [earnings, setEarnings] = useState<Line[]>([
    { id: 1, label: "Basic", amount: "" },
    { id: 2, label: "House rent allowance", amount: "" },
  ]);
  const [deductions, setDeductions] = useState<Line[]>([{ id: 1, label: "Provident fund", amount: "" }]);
  const [thirdOffer, setThirdOffer] = useState(false);
  const [mentionCompeting, setMentionCompeting] = useState(false);
  const [mentionCurrent, setMentionCurrent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<{ url: string; name: string } | null>(null);

  const set = (key: string) => (value: string) => setValues((current) => ({ ...current, [key]: value }));
  const money = (key: string, label: string, hint?: string) => (
    <MoneyField id={key} label={label} hint={hint} value={values[key] ?? ""} onChange={set(key)} />
  );
  const number = (key: string, label: string, placeholder?: string) => (
    <NumberField id={key} label={label} placeholder={placeholder} value={values[key] ?? ""} onChange={set(key)} />
  );

  function buildBody(problems: string[]): Record<string, unknown> {
    const amount = reader(values, problems);
    const structure = {
      regime: values.regime ?? "new",
      pfMode: values.pfMode ?? "statutory-ceiling",
      professionalTax: amount("professionalTax", "professional tax", false),
    };
    if (productId === "salary-report") {
      if (kind === "salary") {
        return {
          kind,
          ...structure,
          annualCtc: amount("annualCtc", "annual CTC", true),
          variableTarget: amount("variableTarget", "variable pay", false),
          basicAnnual: amount("basicAnnual", "annual Basic", false),
        };
      }
      const payPeriodLabel = (values.payPeriod ?? "").trim();
      if (!payPeriodLabel) problems.push("Enter the pay period.");
      const earned = buildLines(earnings, problems);
      if (earned.length === 0) problems.push("Enter at least one earning.");
      return {
        kind,
        payPeriodLabel,
        earnings: earned,
        deductions: buildLines(deductions, problems),
        netPayOnSlip: amount("netPayOnSlip", "net pay on slip", false),
      };
    }
    if (productId === "offer-report") {
      const offers = (thirdOffer ? ["a", "b", "c"] : ["a", "b"]).map((id, i) => ({
        label: (values[`${id}-label`] ?? "").trim() || `Offer ${"ABC"[i]}`,
        annualCtc: amount(`${id}-ctc`, `Offer ${"ABC"[i]} CTC`, true),
        variableTarget: amount(`${id}-variable`, `Offer ${"ABC"[i]} variable pay`, false),
        joiningBonus: amount(`${id}-bonus`, `Offer ${"ABC"[i]} joining bonus`, false),
      }));
      return { kind: "offer", ...structure, offers };
    }
    return {
      kind: "negotiation",
      input: {
        currentCtc: amount("currentCtc", "current CTC", true),
        currentVariablePercent: amount("currentVariable", "current variable share", false) ?? 0,
        proposedCtc: amount("proposedCtc", "offered CTC", true),
        proposedVariablePercent: amount("proposedVariable", "offered variable share", false) ?? 0,
        desiredCtc: amount("desiredCtc", "desired CTC", false) ?? null,
        targetMonthlyTakeHome: amount("targetTakeHome", "target take-home", false) ?? null,
        joiningBonus: amount("joiningBonus", "joining bonus", false) ?? 0,
        relocationExpenses: amount("relocation", "relocation expenses", false) ?? 0,
        competingOfferCtc: amount("competingCtc", "competing offer CTC", false) ?? null,
        regime: structure.regime,
        pfMode: structure.pfMode,
        basicSharePercent: amount("basicShare", "basic share", false) ?? 40,
        professionalTax: structure.professionalTax ?? 2500,
        variablePayoutPercent: amount("payout", "variable payout", false) ?? 100,
      },
      noticeDays: amount("noticeDays", "notice period", false),
      mentionCompetingOffer: mentionCompeting,
      mentionCurrentCtc: mentionCurrent,
    };
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problems: string[] = [];
    const body = buildBody(problems);
    if (problems.length > 0) {
      setError([...new Set(problems)].join(" "));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const issued = await fetch("/api/payments/download-token", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderId: order.orderId, accessKey: order.accessKey }),
      });
      const grant = (await issued.json()) as { token?: string; message?: string };
      if (!issued.ok || !grant.token) throw new Error(grant.message ?? "This order cannot download a report.");
      const response = await fetch("/api/payments/report", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${grant.token}` },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const reply = (await response.json()) as { message?: string };
        throw new Error(reply.message ?? "The report could not be produced.");
      }
      const name = /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? "salaryexit-report.pdf";
      const url = URL.createObjectURL(await response.blob());
      if (file) URL.revokeObjectURL(file.url);
      setFile({ url, name });
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      trackEvent("paid_report_generated", { report_type: productId });
      onGenerated();
    } catch (failure) {
      setError(failure instanceof Error && failure.message ? failure.message : "Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4" aria-labelledby="report-heading">
      <h2 id="report-heading" className="text-lg font-semibold text-foreground">Create your report</h2>
      <p className="text-sm text-foreground-secondary">
        What you type here is sent once to build the PDF and is not saved by SalaryExit. You can create this report{" "}
        {remaining} more {remaining === 1 ? "time" : "times"} with this purchase.
      </p>

      {productId === "salary-report" ? (
        <>
          <ChoiceGroup name="kind" legend="Report type" value={kind} onChange={setKind} options={[{ value: "salary", label: "Salary breakdown" }, { value: "payslip", label: "Payslip explanation" }]} />
          {kind === "salary" ? (
            <>
              {money("annualCtc", "Annual CTC")}
              {money("variableTarget", "Target variable pay (optional)")}
              {money("basicAnnual", "Annual Basic (optional)", "Assumed at 40% of CTC if blank")}
              <StructureFields values={values} set={set} />
            </>
          ) : (
            <>
              <FormField id="payPeriod" label="Pay period">
                <Input id="payPeriod" autoComplete="off" maxLength={60} placeholder="December 2026" value={values.payPeriod ?? ""} onChange={(e) => set("payPeriod")(e.target.value)} />
              </FormField>
              <LineEditor legend="Earnings" idPrefix="earning" lines={earnings} onChange={setEarnings} />
              <LineEditor legend="Deductions" idPrefix="deduction" lines={deductions} onChange={setDeductions} />
              {money("netPayOnSlip", "Net pay shown on the slip (optional)")}
            </>
          )}
        </>
      ) : null}

      {productId === "offer-report" ? (
        <>
          {(thirdOffer ? ["a", "b", "c"] : ["a", "b"]).map((id, i) => (
            <fieldset key={id} className="space-y-3 rounded-xl border border-border p-3">
              <legend className="px-1 text-sm font-semibold text-foreground">Offer {"ABC"[i]}</legend>
              <FormField id={`${id}-label`} label={`Offer ${"ABC"[i]} name (optional)`}>
                <Input id={`${id}-label`} autoComplete="off" maxLength={60} value={values[`${id}-label`] ?? ""} onChange={(e) => set(`${id}-label`)(e.target.value)} />
              </FormField>
              {money(`${id}-ctc`, `Offer ${"ABC"[i]} annual CTC`)}
              {money(`${id}-variable`, `Offer ${"ABC"[i]} variable pay (optional)`)}
              {money(`${id}-bonus`, `Offer ${"ABC"[i]} joining bonus (optional)`)}
            </fieldset>
          ))}
          {!thirdOffer ? (
            <Button variant="secondary" className="min-h-11" onClick={() => setThirdOffer(true)}>Add a third offer</Button>
          ) : null}
          <StructureFields values={values} set={set} />
        </>
      ) : null}

      {productId === "negotiation-pack" ? (
        <>
          {money("currentCtc", "Current annual CTC")}
          {number("currentVariable", "Current variable share of CTC, % (optional)", "0")}
          {money("proposedCtc", "Offered annual CTC")}
          {number("proposedVariable", "Offered variable share of CTC, % (optional)", "0")}
          {money("desiredCtc", "CTC you want", "Enter this or a target take-home")}
          {money("targetTakeHome", "Target monthly take-home (optional)")}
          {money("joiningBonus", "Joining bonus offered (optional)")}
          {money("relocation", "Relocation expenses (optional)")}
          {money("competingCtc", "Another offer’s CTC, only if you have one (optional)")}
          {number("basicShare", "Basic as % of CTC (optional)", "40")}
          {number("payout", "Variable payout you expect, % (optional)", "100")}
          {number("noticeDays", "Notice period in days (optional)")}
          <StructureFields values={values} set={set} />
          <CheckboxField id="mention-competing" label="Mention the other offer in the email draft" checked={mentionCompeting} onChange={setMentionCompeting} />
          <CheckboxField id="mention-current" label="Mention my current CTC in the email draft" checked={mentionCurrent} onChange={setMentionCurrent} />
        </>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-xl border border-negative bg-negative-bg p-4 text-sm text-negative">{error}</p>
      ) : null}
      <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={busy || remaining <= 0}>
        {busy ? "Creating the PDF…" : "Create and download PDF"}
      </Button>
      {remaining <= 0 ? (
        <p className="text-sm text-foreground-secondary">All reports included with this purchase have been created. Contact us if you need help.</p>
      ) : null}
      <div aria-live="polite">
        {file ? (
          <p className="text-sm text-positive">
            Your PDF is ready.{" "}
            <a href={file.url} download={file.name} className="inline-flex min-h-11 items-center font-medium underline">
              Save it again
            </a>
          </p>
        ) : null}
      </div>
      <p className="text-xs text-foreground-muted">
        Reports are estimates for planning, not tax filing, legal or financial advice.
      </p>
    </form>
  );
}
