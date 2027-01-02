# Content-ready URL inventory (1 January 2027)

Production base: `https://www.salaryexit.in`. “Implemented locally” means on branch `feature/salaryexit-v2` plus the uncommitted integration tree. Do not promote those URLs yet.

## Live on production (previous release)

`/`, `/calculators`, `/ctc-to-in-hand-calculator`, `/salary-hike-calculator`, `/offer-comparison-calculator`, `/hra-calculator`, `/epf-calculator`, `/gratuity-calculator`, `/lpa/12-lpa-in-hand-salary`, `/for-businesses`

These are the old versions. `/hra-calculator` on production still shows the four-city rule until a hotfix ships.

## Preview only

None. No preview was deployed.

## Implemented locally

| URL | What it is |
|---|---|
| `/salary-hike-calculator` (rebuilt) | Real in-hand hike, five modes |
| `/salary-wrapped`, `/salary-wrapped/2026` | Year summary |
| `/salary-city-comparison-calculator` | Two-city comparison |
| `/challenge` | Salary decision scenarios (fictional) |
| `/resignation-calculator` | Cash runway |
| `/job-switch-tax-calculator` | Tax across employers |
| `/form-16-reconciliation` | Form 130 / Form 16 reconciliation |
| `/salary-updates` and its Form 122 and Form 124 pages | Changes and worksheets |
| `/labour-code-salary-calculator` | Wage definition scenarios |
| `/budget-2027-salary-calculator` | Enacted rules and your own what-if |
| `/salary-structure-optimiser` | Lawful structure comparison |
| `/esop-rsu-calculator` | Exercise, vesting and sale tax |
| `/epf-calculator` (extended) | ₹15,000 and ₹25,000 ceiling comparison |
| `/government-salary` | 7th CPC and 8th CPC what-if |
| `/salary-negotiation` | Targets and draft messages |
| `/payslip-analyser` | Reconciliation from typed values, text, PDF or image |
| `/salary-benchmark-india` | Compare with your own range; no percentile |
| `/salary-reports` | Fictional sample reports; nothing on sale |
| `/refund-policy` | States that paid reports are not on sale; legal review still required |
| `/salary-intelligence` | Noindex explanation; no published cohort |
| `/for-businesses/recruiter-demo`, `/for-businesses/api` | Demo and API notes (API noindex) |
| `/checkout` | Noindex; sales closed |

## Blocked

| Item | Blocker |
|---|---|
| Paid report checkout | Sales flag off; no hosted production database or Razorpay account in this session; legal review |
| Anonymous salary survey | Flag, database and secret unset; collection returns 503 |
| Salary percentile | No suitable dataset |
| Partner placements | No approved partner |
| Preview deployment | GitHub READ only; Vercel team access 403 |

## Still incomplete

Organisation accounts and roles, branded recruiter PDF file, personal paid PDFs from most tools, hike waterfall, data carry-over between tools, tax-year selector, native share on a real phone.
