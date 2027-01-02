/**
 * Payroll checklist the user can download. It is a personal worksheet, never an
 * official form. Contains the user's own figures and stays on their device.
 */

import { toCsv } from "@/lib/business/csv";
import { formatInr } from "@/lib/format-inr";
import type { JobSwitchInput, JobSwitchResult } from "@/lib/financial/job-switch/engine";
import { previousGross } from "@/lib/financial/job-switch/engine";
import { TAX_YEAR_LABEL } from "@/lib/financial/job-switch/tax-year";

export const WORKSHEET_NOTICE =
  "Personal worksheet prepared with SalaryExit. It is NOT Form 122, Form 130 or any official or filed form. Estimates only, not tax advice.";

function rupees(value: number): string {
  return formatInr(Math.round(value));
}

export function balanceSentence(balance: number): string {
  const rounded = Math.round(balance);
  if (rounded > 0) return `Estimated tax not covered by TDS: ${rupees(rounded)}`;
  if (rounded < 0) return `Estimated excess TDS (claim through your return): ${rupees(-rounded)}`;
  return "Estimated TDS matches the tax for the year";
}

type Line = { section: string; item: string; value: string };

function checklistLines(input: JobSwitchInput, result: JobSwitchResult): Line[] {
  const s = result.selected;
  const lines: Line[] = [];
  const add = (section: string, item: string, value = "") => lines.push({ section, item, value });

  input.previous.forEach((p, i) => {
    const section = `Previous employer ${i + 1}`;
    add(section, "Period of employment", `${p.start} to ${p.end}`);
    add(section, "Gross salary (before standard deduction)", rupees(previousGross(p)));
    add(section, "Taxable settlement amounts", rupees(p.settlement));
    add(section, "Exemptions allowed (old regime)", rupees(p.exemptions));
    add(section, "TDS deducted", rupees(p.tds));
    add(section, "Declared to current employer", p.declared ? "Yes" : "No");
  });

  const current = "Current employer";
  add(current, "Joining date", input.current.start);
  add(current, "Salary paid so far", rupees(input.current.salaryPaid));
  add(current, "Joining bonus", rupees(input.current.joiningBonus));
  add(current, "Expected salary for the rest of the year", rupees(result.futureSalary));
  add(current, "TDS deducted so far", rupees(input.current.tdsSoFar));

  const summary = `Estimate (${s.regime} regime, ${TAX_YEAR_LABEL})`;
  add(summary, "Combined income", rupees(result.combinedIncome));
  add(summary, "Taxable income", rupees(s.taxableIncome));
  add(summary, "Tax for the year including cess", rupees(s.liability));
  add(summary, "TDS and TCS so far", rupees(s.tdsSoFar));
  add(summary, s.futureTdsIsModelled ? "Further TDS expected (modelled)" : "Further TDS expected", rupees(s.futureTds));
  add(summary, "Balance", balanceSentence(s.balance));
  add(summary, "Payroll months left", String(result.remainingMonths));
  if (s.additionalPerMonth !== null) add(summary, "Extra TDS needed per remaining month", rupees(s.additionalPerMonth));

  const todo = "To do";
  add(todo, "Collect a salary and TDS statement and payslips from each previous employer (Form 130, earlier Form 16, is due by 15 June after the Tax Year)");
  add(todo, "Give Form 122 (earlier Forms 12B and 12BAA) to the current employer as early as possible");
  add(todo, "Give Form 124 (earlier Form 12BB) with evidence for any claims you want payroll to count");
  add(todo, "Ask payroll to adjust TDS over the remaining months and share the revised tax sheet");
  add(todo, "Match every employer’s TDS against Form 168 (earlier Form 26AS / AIS) before filing");
  for (const warning of result.warnings) add("Check", warning);
  return lines;
}

export function buildChecklistText(input: JobSwitchInput, result: JobSwitchResult): string {
  const out = [`Job switch payroll checklist — ${TAX_YEAR_LABEL}`, WORKSHEET_NOTICE];
  let section = "";
  for (const line of checklistLines(input, result)) {
    if (line.section !== section) {
      section = line.section;
      out.push("", section);
    }
    out.push(line.value ? `- ${line.item}: ${line.value}` : `[ ] ${line.item}`);
  }
  return `${out.join("\n")}\n`;
}

export function buildChecklistCsv(input: JobSwitchInput, result: JobSwitchResult): string {
  return toCsv([
    ["section", "item", "value"],
    ["Notice", WORKSHEET_NOTICE, ""],
    ...checklistLines(input, result).map((l) => [l.section, l.item, l.value]),
  ]);
}
