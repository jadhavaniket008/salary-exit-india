import { GovernmentSalaryClient } from "@/components/government/GovernmentSalaryClient";
import { StatusKey } from "@/components/government/StatusTag";
import { ToolPageShell, type SourceLink } from "@/components/tools/ToolPageShell";
import { formatInr } from "@/lib/format-inr";
import { EXAMPLE_GOV_FORM, parseGovForm } from "@/lib/financial/government/form";
import {
  PAY_LEVELS,
  PAY_MATRIX,
  PAY_MATRIX_AMENDMENT_COPY_URL,
  PAY_MATRIX_SOURCE_URL,
  entryPay,
  isLevelOfficial,
} from "@/lib/financial/government/pay-matrix";
import { computeGovernmentSalary } from "@/lib/financial/government/salary";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("governmentSalary");

function workedExample() {
  const { value } = parseGovForm(EXAMPLE_GOV_FORM);
  return value ? computeGovernmentSalary(value) : null;
}

const SOURCES: SourceLink[] = [
  { label: "CCS (Revised Pay) Rules 2016 and pay matrix, G.S.R. 721(E)", url: PAY_MATRIX_SOURCE_URL, note: "Official" },
  { label: "CCS (Revised Pay) Amendment Rules 2017, G.S.R. 592(E) (Level 13)", url: PAY_MATRIX_AMENDMENT_COPY_URL, note: "Secondary: third-party copy" },
  { label: "Department of Expenditure: DA from 1 July 2026", url: "https://doe.gov.in/files/circulars_document/7thCPCEng.pdf", note: "Official" },
  { label: "Department of Expenditure: HRA order, 7 July 2017", url: "https://doe.gov.in/files/cenetral-pay_document/HRA_Eng_1.pdf", note: "Official" },
  { label: "Department of Expenditure: transport allowance for Levels 1–2, 2 August 2017", url: "https://doe.gov.in/files/cenetral-pay_document/TPTA_Eng.pdf", note: "Official" },
  { label: "Transport allowance main order, 7 July 2017", url: "https://www.dtf.in/wp-content/files/MOF_O.M._dated_07.07.2017-Implementation_of_the_recommendations_of_the_7th_Central_Pay_Commission_relating_to_grant_of_Transport_Allowance_to_Central_Government_employees.pdf", note: "Secondary: third-party copy" },
  { label: "PFRDA: NPS for Central Government employees", url: "https://pfrda.org.in/schemes/national-pension-system/nps-for-central-government", note: "Official" },
  { label: "Unified Pension Scheme notification, 24 January 2025", url: "https://pfrda.org.in/documents/33652/170175/Gazette_Notification+on+UPS.pdf", note: "Official" },
  { label: "Department of Financial Services: UPS FAQs", url: "https://financialservices.gov.in/sites/default/files/ups/2026-01/FAQs-UPS.pdf", note: "Official" },
  { label: "CGHS subscription rates order, 9 January 2017", url: "https://www.dtf.in/wp-content/files/MoHFW_O.M._dated_09.01.2017-Revision_of_rates_of_subscription_under_CGHS_due_to_revision_of_pay__allowances_and_pensionfamily_pension_on_account_of_7th_CPC_recommendations.pdf", note: "Secondary: third-party copy" },
  { label: "CGEGIS 1980 scheme and 1990 subscription rates", url: "https://doe.gov.in/files/circulars_document/CGEGIS1980updating06102016.pdf", note: "Official" },
  { label: "CGEGIS rates continuing after the 7th CPC", url: "https://www.staffnews.in/2016/06/7th-cpc-recommendation-on-cgegis-is-no.html", note: "Secondary" },
  { label: "8th Central Pay Commission resolution, 3 November 2025", url: "https://cdnbbsr.s3waas.gov.in/s354b2b21af94108d83c2a909d5b0a6a50/uploads/2026/01/202601081237620179.pdf", note: "Official" },
  { label: "Lok Sabha answer on the 8th CPC, 10 August 2026", url: "https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3571_uBzBwv.pdf", note: "Official" },
  { label: "Income-tax Act 2025 as amended", url: "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf", note: "Official" },
];

const FAQ = [
  {
    question: "Has the 8th Pay Commission fitment factor been announced?",
    answer:
      "No. We found no fitment factor, pay matrix, effective date or arrears announced up to 31 December 2026. The Commission’s report is due about early May 2027. Any figure in the what-if view comes from the number you type.",
  },
  {
    question: "Does this calculator compute the pay matrix with a 3% formula?",
    answer:
      "No. Each cell is taken from the Schedule to the pay rules. An increment is the next cell down in the same Level, which is not always exactly 3% higher.",
  },
  {
    question: "Why is Level 13 marked unconfirmed?",
    answer:
      "The original 2016 official rules show an entry of ₹1,18,500. A 2017 amendment raised it to ₹1,23,100 and replaced the column, but we read that amendment only in a third-party copy.",
  },
  {
    question: "Why are transport allowance, CGHS and CGEGIS editable?",
    answer:
      "We could not confirm the current rates or their continuation from an official copy, except the Levels 1–2 transport upgrade. Enter the amounts on your pay slip to replace the suggestions.",
  },
  {
    question: "Is this an official government calculator?",
    answer: "No. SalaryExit is not affiliated with any government body. Use it for planning and confirm figures with your office.",
  },
];

const cellClass = "px-2 py-2 sm:px-3";

export default function GovernmentSalaryPage() {
  const example = workedExample();

  return (
    <ToolPageShell
      toolId="governmentSalary"
      ruleLabel="7th CPC · DA 63% · Tax Year 2026–27"
      faq={FAQ}
      sources={SOURCES}
      content={
        <div className="space-y-8 text-sm leading-relaxed text-foreground-secondary">
          {example ? (
            <section aria-labelledby="gov-example-heading" className="space-y-2">
              <h2 id="gov-example-heading" className="text-lg font-semibold text-foreground">
                Illustrative example: Level 6 entry pay in an X city
              </h2>
              <p>
                Basic pay {formatInr(example.basicPay)}, DA at {example.daPercent}% {formatInr(example.da)}, HRA at{" "}
                {example.hraPercent}% {formatInr(example.hra)}, transport allowance {formatInr(example.transportBase)} plus DA on
                it {formatInr(example.transportDa)}. Gross pay is {formatInr(example.gross)} a month.
              </p>
              <p>
                Deductions: NPS share {formatInr(example.employeePension)} (10% of basic + DA), CGHS {formatInr(example.cghs)},
                CGEGIS {formatInr(example.cgegis)} and income tax {formatInr(example.monthlyTax)} a month under the new regime.
                Estimated take-home is <strong className="text-foreground">{formatInr(example.takeHome)}</strong>. Transport
                allowance, CGHS and CGEGIS in this example are unconfirmed rates. Professional tax and other recoveries are not
                included.
              </p>
            </section>
          ) : null}

          <section aria-labelledby="gov-entry-heading" className="space-y-2">
            <h2 id="gov-entry-heading" className="text-lg font-semibold text-foreground">
              7th CPC entry pay by level
            </h2>
            <p>
              Cell 1 is the entry pay. The pay matrix view above lists every cell of each Level. Levels other than 13 come from
              the official 2016 rules; amendments after June 2017 were not checked.
            </p>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Entry pay and number of cells for each pay level</caption>
                <thead className="bg-surface-subtle">
                  <tr>
                    <th scope="col" className={cellClass}>Level</th>
                    <th scope="col" className={`${cellClass} text-right`}>Entry pay</th>
                    <th scope="col" className={`${cellClass} text-right`}>Cells</th>
                  </tr>
                </thead>
                <tbody>
                  {PAY_LEVELS.map((level) => (
                    <tr key={level} className="border-t border-border">
                      <th scope="row" className={`${cellClass} font-medium text-foreground`}>
                        {level}
                        {isLevelOfficial(level) ? "" : " (unconfirmed)"}
                      </th>
                      <td className={`${cellClass} text-right tabular-nums text-foreground`}>{formatInr(entryPay(level))}</td>
                      <td className={`${cellClass} text-right tabular-nums`}>{PAY_MATRIX[level].length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="gov-allowance-heading" className="space-y-2">
            <h2 id="gov-allowance-heading" className="text-lg font-semibold text-foreground">
              DA, HRA and transport allowance
            </h2>
            <ul className="list-inside list-disc space-y-1">
              <li>DA is 63% of basic pay from 1 July 2026 (60% from 1 January 2026). Fractions of 50 paise and above round up.</li>
              <li>With DA above 50%, HRA is 30% in X, 20% in Y and 10% in Z cities, with monthly minimums of ₹5,400, ₹3,600 and ₹1,800.</li>
              <li>Transport allowance carries DA on top. Listed cities get a higher rate; the main rate table is unconfirmed.</li>
              <li>Levels 1–2 with basic pay of ₹24,200 or more get ₹3,600 in listed cities and ₹1,800 elsewhere, plus DA.</li>
            </ul>
          </section>

          <section aria-labelledby="gov-pension-info-heading" className="space-y-2">
            <h2 id="gov-pension-info-heading" className="text-lg font-semibold text-foreground">
              NPS and UPS
            </h2>
            <p>
              You contribute 10% of basic + DA under either. The Government adds 14% under NPS, or a matching 10% plus an estimated
              8.5% to a pool under UPS. UPS assures 50% of the last 12 months’ average basic pay after 25 years of qualifying
              service, proportionately less for shorter service, with a ₹10,000 minimum after 10 years and 60% family payout.
              These depend on regular contributions and the corpus being transferred; resignation, removal or dismissal gives no
              assured payout. NPS returns are market-linked and are not estimated.
            </p>
          </section>

          <section aria-labelledby="gov-status-heading" className="space-y-3">
            <h2 id="gov-status-heading" className="text-lg font-semibold text-foreground">
              8th Pay Commission: where things stand on 31 December 2026
            </h2>
            <StatusKey />
            <p>
              The what-if view multiplies your current basic pay by a factor you choose, then applies your own DA and HRA
              assumptions. It does not produce a pay matrix or arrears, and it does not predict what the Commission will
              recommend or the Government will accept.
            </p>
          </section>

          <section aria-labelledby="gov-limits-heading" className="space-y-2">
            <h2 id="gov-limits-heading" className="text-lg font-semibold text-foreground">
              Assumptions and limits
            </h2>
            <ul className="list-inside list-disc space-y-1">
              <li>Civilian Central Government pay on the 7th CPC matrix. Defence, railway-specific, autonomous body and state pay are not modelled.</li>
              <li>Income tax is for a resident below 60, using the current month repeated for 12 months.</li>
              <li>Transport allowance is treated as fully taxable; any disability-related exemption is not applied.</li>
              <li>The Government’s NPS or UPS contribution is assumed deductible up to 14% of basic + DA; applying the NPS treatment to UPS is our assumption.</li>
              <li>Non-practising allowance, special allowances, leave travel concession, bonus and arrears are not calculated.</li>
              <li>SalaryExit is not affiliated with any government body. Confirm your pay with your pay slip and official orders.</li>
            </ul>
          </section>
        </div>
      }
    >
      <GovernmentSalaryClient />
    </ToolPageShell>
  );
}
