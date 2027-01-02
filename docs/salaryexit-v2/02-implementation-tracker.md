# SalaryExit 2.0 — implementation tracker

Statuses: `NOT_STARTED`, `IN_PROGRESS`, `IMPLEMENTED`, `TESTED`, `BLOCKED`, `READY_FOR_RELEASE`, `RELEASED`.
A feature is not complete just because its UI exists. Nothing in this programme is `RELEASED`. SalaryExit 2.0 is not ready.

## Working state (1 January 2027)

| Item | Value |
|---|---|
| Branch | `feature/salaryexit-v2` |
| HEAD | `f68dff6` plus uncommitted integration work |
| Pre-existing uncommitted change | `graphify-out/GRAPH_REPORT.md` — owner's; never commit or discard |
| `graphify update .` | Deliberately not run |
| Pushed / deployed | No |
| Preview | Blocked: GitHub READ only; Vercel team 403 |
| Tests | Vitest 734 passed; Playwright 303 passed, 3 skipped, 0 failed |

## Named features

| Feature | Status | Notes |
|---|---|---|
| Real salary hike calculator | TESTED locally / PARTIAL | No waterfall; compare/required modes lack share |
| Result cards, PNG, sharing | TESTED locally | 21 Playwright share flows; real phone unverified |
| Challenge, Wrapped, city, resignation | TESTED locally / PARTIAL | Gaps in `14-feature-reconciliation.md` |
| Job switch tax, Form 122/124 | TESTED locally / PARTIAL | Tax Year 2026–27 only |
| Form 16 / 130 reconciliation | TESTED locally | `/form-16-reconciliation` |
| Payslip PDF and OCR | TESTED locally | No share card |
| Benchmark | TESTED locally | Percentiles BLOCKED: no dataset |
| Survey | BLOCKED live | Code present; 503 without flag, database and secret |
| Sample reports | TESTED locally | Nine PDFs downloadable |
| Payments | TESTED fail-closed | Sales off; live keys refused |
| Negotiation pack | TESTED locally | Paid pack not on sale |
| Recruiter demo and API | PARTIAL | API 503; no organisations |
| Partnerships | BLOCKED | Mounted; empty partner list |
| Salary intelligence | PARTIAL | Noindex; no observed cohort |
| Analytics | PARTIAL | Dashboards unverified; some events unused |
| Journey discovery | TESTED locally | Eight homepage journeys |

## Cross-cutting

| Item | Status |
|---|---|
| Feature reconciliation (`14`) | Written 1 January 2027 |
| Marketing handoff (`16`) | Written; nothing safe to promote |
| Release report (`18`) | Written; do not declare 2.0 ready |
| Financial audit (`17`) | Completed; open gratuity/PT/senior items remain |
| Refund policy | Page exists; legal review required |
| Integrity | 1 pre-existing CTC to in-hand failure |
| IndexNow hostname | Apex and www derived without `www.www.` |
| Freshness dates | Still disagree |

## Exact next step

Keep production unchanged. A preview needs GitHub write access or Vercel team access, with every commercial flag still off.
