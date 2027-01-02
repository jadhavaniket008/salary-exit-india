/** The four statuses kept apart on every government-pay screen. Text, not colour, carries the meaning. */

export const STATUS_DEFINITIONS = {
  existing: {
    label: "Official existing",
    detail: "7th Pay Commission pay matrix, DA 63% from 1 July 2026 and HRA rules in force. Rates we could read only in third-party copies are marked unconfirmed.",
  },
  announced: {
    label: "Officially announced",
    detail: "The 8th Central Pay Commission was constituted on 3 November 2025 with terms of reference and 18 months to report (about early May 2027, our calculation).",
  },
  proposed: {
    label: "Proposed",
    detail: "Nothing to show. We found no 8th CPC report, interim report, fitment factor, pay matrix or effective date announced up to 31 December 2026.",
  },
  hypothetical: {
    label: "Your hypothetical",
    detail: "Anything calculated from a fitment factor or rate you type. It is not a forecast and has not been approved by anyone.",
  },
} as const;

export type PayStatus = keyof typeof STATUS_DEFINITIONS;

export function StatusTag({ status }: { status: PayStatus }) {
  return (
    <span className="inline-block rounded border border-border-strong bg-surface px-2 py-0.5 text-xs font-semibold text-foreground">
      {STATUS_DEFINITIONS[status].label}
    </span>
  );
}

export function StatusKey() {
  return (
    <dl className="space-y-3 text-sm">
      {(Object.keys(STATUS_DEFINITIONS) as PayStatus[]).map((status) => (
        <div key={status}>
          <dt>
            <StatusTag status={status} />
          </dt>
          <dd className="mt-1 text-foreground-secondary">{STATUS_DEFINITIONS[status].detail}</dd>
        </div>
      ))}
    </dl>
  );
}
