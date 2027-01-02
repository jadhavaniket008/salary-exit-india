import {
  explainOffer,
  OFFER_ASSUMPTIONS,
  OFFER_RULE_LABEL,
  offerSummaryRows,
  type OfferBreakdown,
  type OfferInput,
} from "@/lib/business/offer";
import { formatInr } from "@/lib/format-inr";

/**
 * Candidate-facing summary. Used for the on-screen preview and for print, so it
 * keeps light document colours in both themes.
 */
export function OfferSummaryDocument({ input, result, company, accent, illustrative, dateLabel }: {
  input: OfferInput;
  result: OfferBreakdown;
  company: string;
  accent: string;
  illustrative: boolean;
  dateLabel?: string;
}) {
  return (
    <article
      className="space-y-4 rounded-xl border border-[#cccac4] bg-white p-4 text-[#1a1917] sm:p-6"
      style={{ borderTop: `6px solid ${accent}` }}
    >
      <header className="space-y-1">
        <p className="break-words text-lg font-semibold">{company.trim() || "Offer summary"}</p>
        <h3 className="break-words text-base font-semibold">Your offer explained: {input.roleTitle}</h3>
        <p className="text-xs text-[#4a4945]">
          Estimate · {input.regime === "new" ? "New" : "Old"} regime · {OFFER_RULE_LABEL}
          {dateLabel ? ` · Prepared ${dateLabel}` : ""}
          {illustrative ? " · Illustrative example" : ""}
        </p>
      </header>

      <div className="space-y-2 text-sm leading-relaxed">
        {explainOffer(input, result).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>

      <table className="w-full text-left text-sm">
        <caption className="sr-only">Estimated salary breakdown</caption>
        <tbody>
          <tr className="border-t border-[#e5e4df]">
            <th scope="row" className="py-1.5 pr-2 font-medium">Fixed CTC (annual)</th>
            <td className="py-1.5 text-right tabular-nums">{formatInr(input.fixedCtc)}</td>
          </tr>
          {offerSummaryRows(result).map((row) => (
            <tr key={row.label} className="border-t border-[#e5e4df]">
              <th scope="row" className="py-1.5 pr-2 font-medium">{row.label}</th>
              <td className="py-1.5 text-right tabular-nums">{formatInr(row.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div>
        <p className="text-xs font-semibold">Assumptions</p>
        <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs text-[#4a4945]">
          {OFFER_ASSUMPTIONS.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </div>

      <p className="border-t border-[#e5e4df] pt-3 text-xs text-[#4a4945]">
        Estimate prepared with the SalaryExit India recruiter demo. It is not an offer letter, payslip, tax filing
        or legal advice. Actual pay depends on the employer’s payroll and your own tax position.
      </p>
    </article>
  );
}
