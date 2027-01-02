import { EpfCalculatorClient } from "@/components/calculators/clients/EpfCalculatorClient";
import { calculatorMetadata } from "@/lib/calculator-metadata";
import { compareEpfCeiling } from "@/lib/financial/regulatory/epf-change";
import { SOURCES } from "@/lib/financial/regulatory/sources";
import { formatInr } from "@/lib/format-inr";

export const metadata = calculatorMetadata("epf");

export default function EpfCalculatorPage() {
  const wage = 30_000;
  const example = {
    wage,
    change: compareEpfCeiling({ pfWageMonthly: wage, applyCeiling: true, membership: "existing" }),
  };
  return (
    <>
      <EpfCalculatorClient />
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-10 sm:px-6">
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">
            What EPF is and why it shows up on your payslip twice
          </h2>
          <p className="text-foreground-secondary">
            The Employees&apos; Provident Fund (EPF) is a mandatory retirement savings scheme under the
            Employees&apos; Provident Funds and Miscellaneous Provisions Act, 1952. Both you and your employer
            contribute — which is why most payslips show two PF lines: &quot;Employee PF&quot; (deducted from your
            gross) and &quot;Employer PF&quot; (an additional cost that may or may not be inside your CTC).
          </p>
          <p className="text-foreground-secondary">
            Employee contribution is 12% of your PF wage (Basic + Dearness Allowance). Employer
            contribution is also 12%, but it is split three ways — not all of it goes to your EPF account.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">
            EPF, EPS, and EDLI: where your employer&apos;s 12% actually goes
          </h2>
          <p className="text-foreground-secondary">
            The employer&apos;s 12% contribution is split into three components:
          </p>
          <ul className="list-inside list-disc space-y-2 text-foreground-secondary">
            <li>
              <strong>8.33% to EPS (Employees&apos; Pension Scheme):</strong> This funds your pension on
              retirement and is capped at about ₹2,083/month where EPS applies (8.33% of the ₹25,000 statutory wage ceiling).
              EPS money is not in your individual PF account — it goes to a pension pool. You cannot
              withdraw EPS on resignation before 10 years of service (you get a scheme certificate instead).
            </li>
            <li>
              <strong>3.67% to your EPF account</strong> (plus any excess over the ₹25,000 ceiling if
              the employer uses a higher wage base). This amount is yours and accumulates interest.
            </li>
            <li>
              <strong>0.5% to EDLI (Employees&apos; Deposit Linked Insurance Scheme):</strong> Life insurance
              that pays a nominee lump sum in case of employee death while in service. You never see this
              as a benefit unless a claim is made — it is capped at ₹7 lakh as of current rules.
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">
            The ₹25,000 ceiling from 17 September 2026
          </h2>
          <p className="text-foreground-secondary">
            For covered members on the statutory-capped basis, contributions now use up to ₹25,000 of monthly PF wages (modeled here as Basic+DA). If your
            Basic is ₹40,000/month, employer&apos;s statutory minimum PF contribution is 12% × ₹25,000 =
            ₹3,000/month — not 12% × ₹40,000.
          </p>
          <p className="text-foreground-secondary">
            However, many employers choose to contribute on the actual Basic+DA without the ceiling,
            particularly in the organized tech and manufacturing sectors. This is better for employees
            (more savings, higher PF balance) but adds cost to the employer and can significantly
            reduce your monthly in-hand if your Basic is high.
          </p>
          <p className="text-foreground-secondary">
            This is one of the largest sources of mismatch between a generic calculator&apos;s estimate
            and your actual payslip — always check your offer letter or HR portal for which PF rule applies.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">
            Tax Year 2026–27: the ceiling changed mid-year
          </h2>
          <p className="text-foreground-secondary">
            For an existing member with a constant PF wage of {formatInr(example.wage)} a month on the
            capped basis, employee PF is {formatInr(example.change.transition.aprilToAugustMonthly)} a
            month from April to August, {formatInr(example.change.transition.september)} for September
            (16/30 at the old ceiling and 14/30 at the new one) and{" "}
            {formatInr(example.change.transition.octoberToMarchMonthly)} a month from October to March.
            The April–March total is {formatInr(example.change.transition.taxYear)}, compared with{" "}
            {formatInr(example.change.historical.taxYear)} had the ₹15,000 ceiling continued.
          </p>
          <p className="text-sm text-foreground-secondary">
            Sources:{" "}
            {[SOURCES.pfCeiling25000, SOURCES.pfCeiling15000, SOURCES.epfoFaq].map((source, i) => (
              <span key={source.url}>
                {i > 0 ? "; " : ""}
                <a className="underline underline-offset-2" href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.label}
                </a>
              </span>
            ))}
            .
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">
            VPF: why some employees contribute more than mandatory
          </h2>
          <p className="text-foreground-secondary">
            Voluntary Provident Fund (VPF) allows you to contribute more than the mandatory 12% to your
            EPF account — up to 100% of Basic+DA. The interest rate on VPF is the same as EPF (announced
            annually by the EPFO, typically 8–8.5% in recent years), which is significantly higher than
            most bank FDs.
          </p>
          <p className="text-foreground-secondary">
            VPF contributions qualify for 80C deduction under the old tax regime (within the ₹1.5 lakh
            overall 80C cap). Interest earned up to ₹2.5 lakh of annual employee contributions (EPF +
            VPF combined) is tax-free. Above this threshold, interest is taxable from FY 2021-22 onwards.
          </p>
        </section>
      </div>
    </>
  );
}
