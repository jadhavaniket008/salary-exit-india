/** Per-field confidence for values read from a document or pasted text. */

import type { ConfidenceLevel, FieldConfidence, PayslipFieldId } from "./types";

export type FieldConfidences = Partial<Record<PayslipFieldId, FieldConfidence>>;

const RANK: Record<ConfidenceLevel, number> = { high: 2, medium: 1, low: 0 };

/** Lowers (never raises) a field's confidence and records why. */
export function lowerConfidence(
  fields: FieldConfidences,
  field: PayslipFieldId,
  level: ConfidenceLevel,
  reason?: string
): void {
  const current = fields[field] ?? { level: "high" as const, reasons: [] };
  fields[field] = {
    level: RANK[level] < RANK[current.level] ? level : current.level,
    reasons: reason && !current.reasons.includes(reason) ? [...current.reasons, reason] : current.reasons,
  };
}

/** Low-confidence fields the user has neither edited nor ticked. */
export function unconfirmedFields(
  fields: FieldConfidences,
  confirmed: ReadonlySet<PayslipFieldId> | readonly PayslipFieldId[]
): PayslipFieldId[] {
  const done = new Set(confirmed);
  return (Object.entries(fields) as [PayslipFieldId, FieldConfidence][])
    .filter(([field, confidence]) => confidence.level === "low" && !done.has(field))
    .map(([field]) => field);
}
