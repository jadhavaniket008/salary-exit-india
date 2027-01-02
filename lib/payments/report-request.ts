/**
 * Turns the inputs a buyer sends at download time into a Report, using the pure
 * builders in lib/reports. Pure: nothing here is stored or logged.
 */

import { analyseNegotiation, type NegotiationInput } from "@/lib/financial/negotiation/analysis";
import { buildNegotiationTemplates } from "@/lib/financial/negotiation/templates";
import { MAX_AMOUNT } from "@/lib/financial/money";
import {
  buildNegotiationPackReport,
  buildOfferComparisonReport,
  buildPayslipReport,
  buildSalaryBreakdownReport,
  type LabelledAmount,
  type ReportPfMode,
} from "@/lib/reports/builders";
import type { Report, ReportMeta } from "@/lib/reports/model";
import type { ProductId } from "./types";

export const MAX_PAYSLIP_LINES = 30;
const MAX_LABEL = 60;

export type ReportRequestResult = { ok: true; report: Report } | { ok: false; error: string };

class InputError extends Error {}

type Json = Record<string, unknown>;

function object(value: unknown, label: string): Json {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new InputError(`${label} is missing.`);
  }
  return value as Json;
}

function number(value: unknown, label: string, { max = MAX_AMOUNT }: { max?: number } = {}): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > max) {
    throw new InputError(`${label} must be a number from 0 to ${max.toLocaleString("en-IN")}.`);
  }
  return value;
}

const optionalNumber = (value: unknown, label: string, options?: { max?: number }) =>
  value === undefined || value === null ? undefined : number(value, label, options);

function text(value: unknown, label: string): string {
  const cleaned = typeof value === "string" ? value.replace(/\p{Cc}/gu, " ").trim() : "";
  if (!cleaned || cleaned.length > MAX_LABEL) throw new InputError(`${label} must be 1 to ${MAX_LABEL} characters.`);
  return cleaned;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  const match = allowed.find((option) => option === value);
  if (!match) throw new InputError(`${label} is not a supported choice.`);
  return match;
}

function list(value: unknown, label: string, min: number, max: number): Json[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    throw new InputError(`Enter ${min} to ${max} ${label}.`);
  }
  return value.map((item, i) => object(item, `${label} ${i + 1}`));
}

const REGIMES = ["new", "old"] as const;
const PF_MODES: readonly ReportPfMode[] = ["statutory-ceiling", "full-basic", "none"];

function structure(body: Json) {
  return {
    regime: oneOf(body.regime, REGIMES, "Tax regime"),
    pfMode: body.pfMode === undefined ? undefined : oneOf(body.pfMode, PF_MODES, "PF setting"),
    professionalTax: optionalNumber(body.professionalTax, "Professional tax"),
  };
}

const figures = (body: Json, label: string) => ({
  annualCtc: number(body.annualCtc, `${label} CTC`),
  variableTarget: optionalNumber(body.variableTarget, `${label} variable pay`),
  basicAnnual: optionalNumber(body.basicAnnual, `${label} Basic`),
});

const lines = (value: unknown, label: string, min: number): LabelledAmount[] =>
  list(value, label, min, MAX_PAYSLIP_LINES).map((row) => ({
    label: text(row.label, `${label} name`),
    amount: number(row.amount, `${label} amount`),
  }));

function negotiation(body: Json, meta: ReportMeta): Report {
  const raw = object(body.input, "Negotiation inputs");
  const nullable = (key: string, label: string) => optionalNumber(raw[key], label) ?? null;
  const input: NegotiationInput = {
    currentCtc: number(raw.currentCtc, "Current CTC"),
    currentVariablePercent: number(raw.currentVariablePercent, "Current variable share"),
    proposedCtc: number(raw.proposedCtc, "Offered CTC"),
    proposedVariablePercent: number(raw.proposedVariablePercent, "Offered variable share"),
    desiredCtc: nullable("desiredCtc", "Desired CTC"),
    targetMonthlyTakeHome: nullable("targetMonthlyTakeHome", "Target monthly take-home"),
    joiningBonus: number(raw.joiningBonus, "Joining bonus"),
    relocationExpenses: number(raw.relocationExpenses, "Relocation expenses"),
    competingOfferCtc: nullable("competingOfferCtc", "Competing offer CTC"),
    regime: oneOf(raw.regime, REGIMES, "Tax regime"),
    pfMode: oneOf(raw.pfMode, PF_MODES, "PF setting"),
    basicSharePercent: number(raw.basicSharePercent, "Basic share"),
    professionalTax: number(raw.professionalTax, "Professional tax"),
    variablePayoutPercent: number(raw.variablePayoutPercent, "Variable payout"),
  };
  const outcome = analyseNegotiation(input);
  if (!outcome.ok) throw new InputError(Object.values(outcome.errors).join(" "));
  const { result } = outcome;
  const templates = buildNegotiationTemplates({
    currentCtc: input.currentCtc,
    proposedCtc: input.proposedCtc,
    askCtc: result.ask.ctc,
    proposedVariablePercent: input.proposedVariablePercent,
    offeredJoiningBonus: input.joiningBonus,
    suggestedBonusRequest: result.joiningBonus.suggestedRequest,
    relocationExpenses: input.relocationExpenses,
    noticeDays: optionalNumber(body.noticeDays, "Notice period", { max: 365 }) ?? null,
    competingOfferCtc: input.competingOfferCtc,
    mentionCompetingOffer: body.mentionCompetingOffer === true,
    mentionCurrentCtc: body.mentionCurrentCtc === true,
  });
  return buildNegotiationPackReport({ input, result, templates }, meta);
}

function build(productId: ProductId, body: Json, meta: ReportMeta): Report {
  if (productId === "salary-report") {
    if (oneOf(body.kind, ["salary", "payslip"], "Report type") === "salary") {
      return buildSalaryBreakdownReport({ ...figures(body, "Annual"), ...structure(body) }, meta);
    }
    return buildPayslipReport(
      {
        payPeriodLabel: text(body.payPeriodLabel, "Pay period"),
        earnings: lines(body.earnings, "earnings", 1),
        deductions: lines(body.deductions, "deductions", 0),
        netPayOnSlip: optionalNumber(body.netPayOnSlip, "Net pay on slip"),
      },
      meta
    );
  }
  if (productId === "offer-report") {
    oneOf(body.kind, ["offer"], "Report type");
    return buildOfferComparisonReport(
      {
        ...structure(body),
        offers: list(body.offers, "offers", 2, 3).map((offer, i) => ({
          label: text(offer.label, `Offer ${i + 1} name`),
          joiningBonus: optionalNumber(offer.joiningBonus, `Offer ${i + 1} joining bonus`),
          ...figures(offer, `Offer ${i + 1}`),
        })),
      },
      meta
    );
  }
  oneOf(body.kind, ["negotiation"], "Report type");
  return negotiation(body, meta);
}

/** The date in India, so a report made after midnight IST is not dated yesterday. */
export const indiaDate = (now: Date) => new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);

export function parseReportRequest(productId: ProductId, body: unknown, now: Date): ReportRequestResult {
  try {
    const meta: ReportMeta = { reportDate: indiaDate(now) };
    return { ok: true, report: build(productId, object(body, "Report inputs"), meta) };
  } catch (error) {
    // Builders throw RangeError with a message meant for the person typing.
    if (error instanceof InputError || error instanceof RangeError) return { ok: false, error: error.message };
    throw error;
  }
}
