import Link from "next/link";
import { REFERENCE_CHANGES, SALARY_UPDATES } from "@/components/salary-updates/updates-data";
import { CompareTable } from "@/components/tools/fields";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { toolMetadata } from "@/lib/tools/metadata";
import type { FaqItem } from "@/types/faq";

export const metadata = toolMetadata("salaryUpdates");

const FAQ: FaqItem[] = [
  {
    question: "What does Tax Year 2026–27 mean?",
    answer:
      "It is the period from 1 April 2026 to 31 March 2027. The Income-tax Act, 2025 uses Tax Year in place of the earlier financial year and assessment year pair.",
  },
  {
    question: "Does an old section or form number still matter?",
    answer:
      "Payslips, HR portals and older documents may still use the earlier names. For years before 1 April 2026 the 1961 Act references apply.",
  },
  {
    question: "Why are some items marked not yet announced?",
    answer:
      "No official publication was found for them by 31 December 2026. They are listed so that expected figures are not mistaken for decided ones.",
  },
];

function Updates() {
  return (
    <div className="space-y-6">
      <section aria-labelledby="changes-heading" className="space-y-3">
        <h2 id="changes-heading" className="text-lg font-semibold text-foreground">
          What changed for salaried people, Tax Year 2026–27
        </h2>
        <p className="text-sm text-foreground-secondary">
          Status and dates as checked on 31 December 2026. Only this Tax Year is covered, so there is no year selector.
        </p>
        <ul className="space-y-3">
          {SALARY_UPDATES.map((u) => (
            <li key={u.title} className="rounded-xl border border-border bg-surface p-4">
              <h3 className="text-base font-semibold text-foreground">{u.title}</h3>
              <p className="mt-1 text-xs font-medium text-foreground-secondary">
                Status: {u.status} · Effective: {u.effective}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-foreground-secondary">{u.detail}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4">
                <Link
                  href={u.link.href}
                  className="inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-2"
                >
                  {u.link.label}
                </Link>
                <a
                  href={u.source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center break-words text-xs text-foreground-muted underline underline-offset-2"
                >
                  Source: {u.source.label}
                </a>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="references-heading" className="space-y-3">
        <h2 id="references-heading" className="text-lg font-semibold text-foreground">Old reference to new reference</h2>
        <CompareTable
          caption="Earlier and current Act sections and form numbers"
          columns={["Earlier", "From 1 April 2026"]}
          rows={REFERENCE_CHANGES.map((r) => ({ label: r.topic, values: [r.earlier, r.now] }))}
        />
      </section>
    </div>
  );
}

const SOURCES = [
  {
    label: "Income-tax Act, 2025 (as amended by Finance Act, 2026)",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf",
    note: "Official",
  },
  {
    label: "Income-tax Rules, 2026",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/en-notified-it-rules-2026-20-03-2026-pdf",
    note: "Official",
  },
  { label: "Income Tax Department: tax rates", url: "https://wm.incometaxindia.gov.in/w/%E2%80%8Btax-rates-2", note: "Official" },
];

export default function SalaryUpdatesPage() {
  return (
    <ToolPageShell toolId="salaryUpdates" ruleLabel="Tax Year 2026–27" faq={FAQ} sources={SOURCES}>
      <Updates />
    </ToolPageShell>
  );
}
