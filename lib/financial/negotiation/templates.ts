/**
 * Deterministic, original negotiation drafts. No AI calls.
 *
 * Honesty rules enforced here:
 * - A competing offer appears only if the user entered one AND chose to mention it.
 * - No market benchmarks, percentiles or claims about other people’s pay.
 * - Current CTC appears only if the user chose to disclose it.
 * - Placeholders in [brackets] are left for the user to fill in.
 */

import { formatInr } from "@/lib/format-inr";

export type TemplateContext = {
  currentCtc: number;
  proposedCtc: number;
  askCtc: number;
  proposedVariablePercent: number;
  offeredJoiningBonus: number;
  suggestedBonusRequest: number | null;
  relocationExpenses: number;
  noticeDays: number | null;
  competingOfferCtc: number | null;
  mentionCompetingOffer: boolean;
  mentionCurrentCtc: boolean;
};

export type NegotiationTemplates = {
  negotiationEmail: string;
  hrChecklist: string[];
  followUp: string;
  joiningBonusRequest: string;
  structureQuestions: string[];
};

const paragraphs = (parts: (string | null | false)[]): string => parts.filter(Boolean).join("\n\n");

export function buildNegotiationTemplates(context: TemplateContext): NegotiationTemplates {
  const {
    currentCtc,
    proposedCtc,
    askCtc,
    proposedVariablePercent,
    offeredJoiningBonus,
    suggestedBonusRequest,
    relocationExpenses,
    noticeDays,
    competingOfferCtc,
    mentionCompetingOffer,
    mentionCurrentCtc,
  } = context;

  const asksForMore = askCtc > proposedCtc;
  const competing =
    mentionCompetingOffer && competingOfferCtc !== null && competingOfferCtc > 0 ? competingOfferCtc : null;
  const share = Number(proposedVariablePercent.toFixed(1));

  const request = asksForMore
    ? `After reviewing the offer and my own financial plan, I would like to request a total CTC of ${formatInr(askCtc)}${
        share > 0 ? `, with variable pay at no more than ${share}% of CTC` : ""
      }.`
    : "The overall figure works for me. Before I confirm, I would like to understand the salary structure in writing: fixed pay, variable pay and the items included in CTC.";

  const flexibility = asksForMore
    ? "If there is limited room on total CTC, I am open to discussing the fixed and variable mix or a one-time joining bonus."
    : null;

  const negotiationEmail = paragraphs([
    `Subject: [Role] offer — ${asksForMore ? "compensation discussion" : "salary structure confirmation"}`,
    "Hi [Name],",
    `Thank you for offering me the [Role] position at [Company] with a CTC of ${formatInr(proposedCtc)}. I am interested in the role and want to resolve compensation before I respond.`,
    request,
    mentionCurrentCtc && `For reference, my current CTC is ${formatInr(currentCtc)}.`,
    competing !== null &&
      `To be open with you, I also hold another offer with a CTC of ${formatInr(competing)}. I am sharing this so we can discuss with the full picture.`,
    noticeDays !== null && noticeDays > 0 && `My notice period is ${noticeDays} days.`,
    relocationExpenses > 0 &&
      `Joining would involve relocation costs that I estimate at ${formatInr(relocationExpenses)}. Is relocation support available?`,
    flexibility,
    "Could we find a short time this week to talk it through?",
    "Thank you,\n[Your name]",
  ]);

  const followUp = paragraphs([
    "Subject: Following up — [Role] offer",
    "Hi [Name],",
    asksForMore
      ? `I wanted to follow up on my note of [date] about the compensation for the [Role] position, where I asked about a total CTC of ${formatInr(askCtc)}.`
      : "I wanted to follow up on my note of [date] asking for the written salary breakup for the [Role] position.",
    "I understand approvals can take time. Could you let me know where this stands and whether there is a date by which you need my decision?",
    "Thank you,\n[Your name]",
  ]);

  const joiningBonusRequest = paragraphs([
    "Subject: [Role] offer — joining bonus",
    "Hi [Name],",
    suggestedBonusRequest !== null
      ? `Would a one-time joining bonus of ${formatInr(suggestedBonusRequest)}${
          offeredJoiningBonus > 0 ? ` (in place of the ${formatInr(offeredJoiningBonus)} currently offered)` : ""
        } be possible for the [Role] position?${
          relocationExpenses > 0 ? " It would help with relocation and first-year costs." : ""
        }`
      : offeredJoiningBonus > 0
        ? `Thank you for including a joining bonus of ${formatInr(offeredJoiningBonus)}. I would like to confirm its terms.`
        : "Is a one-time joining bonus available for the [Role] position?",
    "If so, could you confirm in writing when it is paid, how it is taxed through payroll, and whether any part must be repaid if I leave within a set period (and whether that repayment is calculated on the gross or net amount)?",
    "Thank you,\n[Your name]",
  ]);

  const hrChecklist = [
    "Total CTC and the annual fixed cash amount, written separately.",
    "Variable pay: target, how it is measured, when it is paid and whether year one is pro-rated.",
    "Which employer costs sit inside CTC (employer PF, gratuity, insurance, other benefits).",
    "Basic salary amount and how employee PF is calculated.",
    offeredJoiningBonus > 0 || suggestedBonusRequest !== null
      ? "Joining bonus: payment date and repayment (clawback) terms."
      : "Whether a joining bonus is available, and its repayment terms.",
    relocationExpenses > 0
      ? "Relocation support: amount, what it covers, bills required and repayment terms."
      : "Work location and any expectation to relocate or travel.",
    noticeDays !== null && noticeDays > 0
      ? `Joining date that fits your ${noticeDays}-day notice period, and whether notice buyout is supported.`
      : "Joining date, your notice period and whether notice buyout is supported.",
    "Probation length and the notice period that applies during and after probation.",
    "Appraisal cycle and when you first become eligible for a revision.",
    "The final figures in a written offer letter before you resign.",
  ];

  const structureQuestions = [
    "Can you share the annual salary breakup, component by component?",
    "How much of the CTC is paid monthly as fixed salary?",
    "Is variable pay guaranteed for any period? What has to happen for a full payout?",
    "Are gratuity, employer PF and insurance premiums included in the CTC figure?",
    "Is employee PF deducted on the statutory wage ceiling or on the full basic salary?",
    "Which components are paid as reimbursements, and what happens if they are not claimed?",
    "Are there any repayment conditions on bonuses, training or relocation?",
    "Which tax regime will payroll assume by default, and when can I change the declaration?",
  ];

  return { negotiationEmail, hrChecklist, followUp, joiningBonusRequest, structureQuestions };
}
