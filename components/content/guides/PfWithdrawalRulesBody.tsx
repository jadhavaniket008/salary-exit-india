import Link from "next/link";
import { ArticleProse } from "@/components/content/ArticleProse";
import { ROUTES } from "@/lib/routes";

export function PfWithdrawalRulesBody() {
  return (
    <ArticleProse>
      <p>
        Your EPF corpus doesn&apos;t behave like a savings account you can dip into whenever you like —
        withdrawal is governed by specific eligibility rules, and getting them wrong costs you either tax
        (TDS on an early withdrawal) or retirement corpus (withdrawing instead of transferring between
        jobs). This guide covers what you can withdraw, when, and what stays taxable.
      </p>

      <h2 id="transfer-vs-withdraw">When you switch jobs: transfer, don&apos;t withdraw</h2>
      <p>
        The single most common mistake is withdrawing PF at every job change instead of transferring it to
        the new employer&apos;s account via the UAN (Universal Account Number) portal. Transferring keeps
        your continuous service clock running — which matters for two separate things: the 5-year rule
        that makes withdrawal tax-free, and your eligible service for the pension component (EPS). Taking a withdrawal benefit instead can disrupt continuity; confirm the treatment of your specific EPF and EPS claims.
      </p>

      <h2 id="full-withdrawal">Full withdrawal after leaving employment</h2>
      <p>
        Withdrawal rules changed during 2025 and 2026. On 19 November 2026, the Central Board of Trustees
        approved a reduction in the final-withdrawal waiting period from 12 months to two months and
        the minimum retained EPF balance from 25% to 10%. See the{" "}
        <a href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=2338667&amp;lang=1&amp;reg=1">official Ministry announcement</a>.
        Board approval alone does not establish that every member&apos;s claim is eligible under the new provisions.
        Confirm the effective notification, applicable scheme and claim eligibility in your EPFO account.
        Retirement and other special circumstances may have different conditions.
      </p>

      <h2 id="partial-withdrawal">Partial withdrawals (advances) while still employed</h2>
      <p>
        The Ministry&apos;s October 2026 summary describes three categories of partial withdrawal: essential
        needs (including illness, education and marriage), housing needs, and special circumstances.
        It reports a standard 12-month service requirement and up to 75% of the eligible balance
        under the revised framework, subject to the conditions of each claim. See the{" "}
        <a href="https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2330727&amp;lang=2&amp;reg=48">official reform summary</a>.
        The subsequent November Board announcement approved further relaxation. Do not assume historical
        five- and seven-year service thresholds, previous balance limits, or newly approved changes apply
        automatically. Confirm eligibility, permitted amounts and documents in the{" "}
        <a href="https://www.epfindia.gov.in/">EPFO portal</a> before relying on an estimate.
      </p>

      <h2 id="eps-separate">The pension component (EPS) is a separate pot</h2>
      <p>
        Part of your employer&apos;s contribution doesn&apos;t go into your withdrawable EPF balance at
        all — it routes into the Employees&apos; Pension Scheme (EPS), which behaves completely
        differently:
      </p>
      <ul>
        <li>
          <strong>Under 10 years of eligible service</strong> — a withdrawal benefit or scheme certificate may be available, subject to eligibility and the applicable rules. The withdrawal benefit is not a personal EPS account balance.
        </li>
        <li>
          <strong>10 years or more of eligible service</strong> — the EPS corpus is no longer withdrawable
          as a lump sum. You become entitled to a monthly pension starting at age 58 (Form 10D), or a
          reduced early pension from age 50 if you choose to claim it sooner.
        </li>
      </ul>
      <p>
        This is why job-hoppers who withdraw PF instead of transferring can accidentally forfeit pension
        eligibility they were close to earning — taking an EPS withdrawal benefit can affect future pensionable service. Check your service history and scheme certificate options before deciding.
      </p>

      <h2 id="tax-treatment">Is your withdrawal actually tax-free?</h2>
      <p>
        The headline rule: EPF withdrawal is <strong>tax-free if you have completed 5 years of continuous
        service</strong> — continuity that survives a PF transfer across employers, so job changes alone
        don&apos;t reset it as long as you transfer rather than withdraw at each switch.
      </p>
      <p>If you withdraw before completing 5 years of continuous service:</p>
      <ul>
        <li>
          <strong>TDS applies at 10%</strong> (with PAN on file) if the withdrawal amount is{" "}
          <strong>₹50,000 or more</strong>. Without PAN, TDS is deducted at the maximum marginal rate.
        </li>
        <li>
          <strong>No TDS</strong> if the amount is below ₹50,000, if you submit Form 121 (which replaced Forms 15G/15H from 1 April 2026; only where your estimated tax for the year is nil), or if the exit was for reasons beyond your control — such as
          ill health, discontinuation of the employer&apos;s business, or other causes specified by EPFO —
          rather than a voluntary resignation.
        </li>
        <li>
          Even where TDS is deducted at withdrawal, the amount can have component-specific tax treatment; TDS is only an advance collection, not the final liability.
        </li>
      </ul>

      <h2 id="how-to-withdraw">How to actually file a claim</h2>
      <p>
        Withdrawals and transfers are filed online through the UAN member portal, provided your UAN is
        KYC-seeded — Aadhaar, PAN, and bank account linked and verified. With KYC in place, EPFO&apos;s
        composite claim forms let you file for final settlement, pension withdrawal, or an advance in a
        single online submission, without needing employer countersignature for most Aadhaar-verified
        claims. If your UAN isn&apos;t KYC-seeded, expect the claim to be rejected or routed through a
        slower offline process with employer attestation.
      </p>

      <h2 id="mistakes">Mistakes that cost people the most</h2>
      <ul>
        <li>
          Withdrawing instead of transferring at each job change without checking the effect on tax and pensionable service.
        </li>
        <li>Letting UAN KYC seeding lapse or stay incomplete, which delays or blocks claims entirely.</li>
        <li>
          Taking frequent partial advances against house/education/marriage purposes, which quietly erodes
          the compounding base of your retirement corpus — advances don&apos;t earn interest once withdrawn.
        </li>
      </ul>
      <p>
        To see how your monthly PF contribution builds up before you get anywhere near withdrawal, use the{" "}
        <Link href={ROUTES.epfCalculator}>EPF contribution calculator</Link>. If you&apos;re modeling a
        job exit and want the full cash picture — PF, gratuity, leave encashment, notice pay — run it
        through the <Link href={ROUTES.finalSettlementCalculator}>final settlement calculator</Link>.
      </p>
    </ArticleProse>
  );
}
