"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { MoneyField } from "@/components/tools/fields";
import { formatInr } from "@/lib/format-inr";
import { parseAmount } from "@/lib/financial/money";
import {
  PAY_MATRIX,
  PAY_MATRIX_AMENDMENT_COPY_URL,
  PAY_MATRIX_SOURCE_URL,
  findCell,
  isLevelOfficial,
  type PayLevel,
} from "@/lib/financial/government/pay-matrix";
import { CURRENT_DA_PERCENT } from "@/lib/financial/government/rates";
import { dearnessAllowance } from "@/lib/financial/government/salary";
import { LevelField, levelName } from "./LevelCellFields";
import { StatusTag } from "./StatusTag";

function lookupMessage(level: PayLevel, raw: string): string {
  if (raw.trim() === "") return "";
  const parsed = parseAmount(raw, { label: "Basic pay", min: 1 });
  if (!parsed.ok) return parsed.error;
  const cells = PAY_MATRIX[level];
  const cell = findCell(level, parsed.value);
  if (cell !== null) {
    const next = cells[cell];
    return `${formatInr(parsed.value)} is Cell ${cell} of Level ${level}. ${next ? `The next increment is Cell ${cell + 1}: ${formatInr(next)}.` : "It is the last cell of this Level."}`;
  }
  const higher = cells.find((pay) => pay > parsed.value);
  return higher
    ? `${formatInr(parsed.value)} is not a cell in Level ${level}. The next higher cell is ${formatInr(higher)}.`
    : `${formatInr(parsed.value)} is above the last cell of Level ${level}.`;
}

export function MatrixExplorer({ initialLevel, onUse }: { initialLevel: PayLevel; onUse: (level: PayLevel, cell: number) => void }) {
  const [level, setLevel] = useState<PayLevel>(initialLevel);
  const [lookup, setLookup] = useState("");
  const cells = PAY_MATRIX[level];
  const official = isLevelOfficial(level);

  return (
    <section aria-labelledby="gov-matrix-heading" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="gov-matrix-heading" className="text-lg font-semibold text-foreground">7th CPC pay matrix</h2>
        <StatusTag status="existing" />
      </div>
      <p className="text-sm text-foreground-secondary">
        {official ? (
          <>
            Cells are copied from the{" "}
            <a className="underline underline-offset-2" href={PAY_MATRIX_SOURCE_URL} target="_blank" rel="noopener noreferrer">
              official 2016 pay rules
            </a>
            . Amendments after June 2017 were not checked.
          </>
        ) : (
          <>
            <strong>Unconfirmed:</strong> the 2017 amendment replaced the Level 13 column and we read it only in a{" "}
            <a className="underline underline-offset-2" href={PAY_MATRIX_AMENDMENT_COPY_URL} target="_blank" rel="noopener noreferrer">
              third-party copy
            </a>
            . Check your pay slip or office order.
          </>
        )}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <LevelField id="gov-matrix-level" label="Show level" value={level} onChange={(value) => { if (value) setLevel(value); }} />
        <MoneyField id="gov-matrix-lookup" label="Find a basic pay (optional)" value={lookup} onChange={setLookup} />
      </div>
      <p role="status" aria-live="polite" className="text-sm font-medium text-foreground">{lookupMessage(level, lookup)}</p>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{levelName(level)}: basic pay in each cell</caption>
          <thead className="bg-surface-subtle text-foreground-secondary">
            <tr>
              <th scope="col" className="px-2 py-2 sm:px-3">Cell</th>
              <th scope="col" className="px-2 py-2 text-right sm:px-3">Basic pay</th>
              <th scope="col" className="px-2 py-2 text-right sm:px-3">With {CURRENT_DA_PERCENT}% DA</th>
              <th scope="col" className="px-2 py-2 text-right sm:px-3"><span className="sr-only">Use in calculator</span></th>
            </tr>
          </thead>
          <tbody>
            {cells.map((pay, index) => (
              <tr key={pay} className="border-t border-border">
                <th scope="row" className="px-2 py-1 font-medium text-foreground sm:px-3">{index + 1}</th>
                <td className="px-2 py-1 text-right font-mono tabular-nums text-foreground sm:px-3">{formatInr(pay)}</td>
                <td className="px-2 py-1 text-right font-mono tabular-nums text-foreground-secondary sm:px-3">
                  {formatInr(pay + dearnessAllowance(pay, CURRENT_DA_PERCENT))}
                </td>
                <td className="px-2 py-1 text-right sm:px-3">
                  <Button
                    variant="ghost"
                    className="min-h-11 min-w-11"
                    aria-label={`Use Level ${level} Cell ${index + 1} in the calculator`}
                    onClick={() => onUse(level, index + 1)}
                  >
                    Use
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
