# Keyword-to-URL map

One primary URL per intent. Source: `lib/tools/registry.ts` (new tools). Existing calculator pages keep their keywords in `lib/calculator-registry.ts`.

| Cluster keywords | URL | Indexed | Title |
|---|---|---|---|
| salary comparison between cities; cost of living salary calculator India; relocation salary calculator; Pune vs Bangalore salary | `/salary-city-comparison-calculator` | Yes | Salary City Comparison Calculator India |
| job switch tax calculator; two employers tax calculator; TDS shortfall calculator; previous employer salary declaration; Form 122; changed job income tax calculator; multiple Form 16; Form 130; tax shortfall after changing jobs | `/job-switch-tax-calculator` | Yes | Job Switch Tax Calculator — Two Employers |
| salary benchmark India; salary percentile India; am I underpaid India | `/salary-benchmark-india` | Yes | Salary Benchmark India — Methodology First |
| payslip analyser; salary slip explanation; payslip deductions India; salary slip calculator | `/payslip-analyser` | Yes | Payslip Analyser — Understand Deductions |
| resignation calculator; financial runway calculator India; can I afford to quit my job; career break planning | `/resignation-calculator` | Yes | Resignation Calculator — Financial Runway |
| salary comparison challenge; which salary is better | `/challenge` | Yes | Salary Challenge — Which Offer Wins? |
| salary wrapped; annual salary summary | `/salary-wrapped` | Yes | Salary Wrapped — Your Year in Salary |
| salary wrapped 2026; my year in salary 2026 | `/salary-wrapped/2026` | Yes | Salary Wrapped 2026 — Year in Salary |
| salary updates India; Income-tax Act 2025 salary; Form 122; Form 124; EPF ceiling 25000 | `/salary-updates` | Yes | Salary Updates India — Tax, PF, Labour Code |
| Form 122; Form 12B; previous employer salary declaration; Form 122 salary | `/salary-updates/previous-employer-declaration-form-122` | Yes | Form 122 — Previous Employer Salary |
| Form 124; Form 12BB; investment proof submission; HRA proof checklist | `/salary-updates/investment-proof-form-124` | Yes | Form 124 Investment Proof Checklist |
| labour code salary calculator; new wage code salary impact; 50 percent wage rule | `/labour-code-salary-calculator` | Yes | Labour Code Salary Calculator — 50% Rule |
| budget 2027 salary calculator; budget 2027 income tax | `/budget-2027-salary-calculator` | Yes | Budget 2027 Salary Calculator (Scenarios) |
| salary structure calculator; salary restructuring; employer NPS take home | `/salary-structure-optimiser` | Yes | Salary Structure Optimiser India |
| ESOP tax calculator India; RSU tax calculator India | `/esop-rsu-calculator` | Yes | ESOP and RSU Tax Calculator India |
| 7th pay commission salary calculator; 8th pay commission calculator; DA calculator; pay matrix | `/government-salary` | Yes | Government Salary Calculator — 7th & 8th CPC |
| salary negotiation email India; how much hike should I ask; counter offer calculator | `/salary-negotiation` | Yes | Salary Negotiation Calculator & Email |
| salary report; job offer comparison report | `/salary-reports` | Yes | Sample Salary Reports |
| salary breakup generator for HR; offer letter salary breakdown | `/for-businesses/recruiter-demo` | Yes | Recruiter Salary Breakdown Demo |
| salary calculator API India | `/for-businesses/api` | No | Salary Calculator API — Pilot Docs |

## Existing URLs that own a cluster

| Cluster | URL |
|---|---|
| CTC to in-hand | `/ctc-to-in-hand-calculator` |
| Required CTC | `/reverse-salary-calculator` |
| Salary hike and appraisal | `/salary-hike-calculator` (extended, same URL) |
| Offer and CTC comparison | `/offer-comparison-calculator` |
| EPF ceiling change | `/epf-calculator` (extended, same URL) |
| HRA | `/hra-calculator` |
| LPA bands | `/lpa/*` |

No search-volume or ranking data was collected for this map. Check Search Console for cannibalisation a few weeks after release, especially job switch tax against the job-switch guides, and Form 122 against the job switch calculator.
