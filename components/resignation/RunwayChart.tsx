import type { MonthRow } from "@/lib/financial/resignation/engine";
import { monthLabel } from "@/lib/financial/resignation/months";
import { inr } from "./display";

const WIDTH = 320;
const HEIGHT = 140;

/** Month-end cash above the reserve. Bars below the zero line are shortfalls. */
export function RunwayChart({ rows, startMonth, title }: { rows: MonthRow[]; startMonth: string | null; title: string }) {
  const values = rows.map((row) => row.closing);
  const highest = Math.max(0, ...values);
  const lowest = Math.min(0, ...values);
  const range = highest - lowest || 1;
  const zeroY = (highest / range) * HEIGHT;
  const slot = WIDTH / rows.length;
  const firstShort = rows.find((row) => row.closing < -0.005);
  const summary = `${title}: cash above reserve over ${rows.length} months. ${
    firstShort ? `It first falls short in ${monthLabel(startMonth, firstShort.month)}.` : "It does not fall short in this period."
  }`;

  return (
    <figure className="rounded-xl border border-border bg-surface p-4">
      <figcaption className="text-sm font-semibold text-foreground">{title}: cash above reserve at month end</figcaption>
      <p className="mt-1 text-xs text-foreground-secondary">
        Highest {inr(highest)} · lowest {inr(lowest)}
      </p>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={summary}
        className="mt-3 h-36 w-full"
      >
        {rows.map((row, index) => {
          const size = (Math.abs(row.closing) / range) * HEIGHT;
          return (
            <rect
              key={row.month}
              x={index * slot + slot * 0.15}
              width={slot * 0.7}
              y={row.closing >= 0 ? zeroY - size : zeroY}
              height={size}
              className={row.closing >= 0 ? "fill-accent-solid" : "fill-negative"}
            />
          );
        })}
        <line x1="0" x2={WIDTH} y1={zeroY} y2={zeroY} className="stroke-foreground-muted" strokeWidth="1" />
      </svg>
      <div className="mt-1 flex justify-between text-xs text-foreground-muted">
        <span>{monthLabel(startMonth, 1)}</span>
        <span>{monthLabel(startMonth, rows.length)}</span>
      </div>
      <p className="mt-1 text-xs text-foreground-muted">
        Bars above the line are cash left; bars below it are shortfalls. Exact figures are in the month-by-month table.
      </p>
    </figure>
  );
}
