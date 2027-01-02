# 16 — Marketing handoff (1 January 2027)

Nothing in this handoff is live as SalaryExit 2.0. There is **no preview URL**. Production remains `https://www.salaryexit.in` on the previous release.

Intended production URLs below use `https://www.salaryexit.in`. They were verified only on a local production build (`http://127.0.0.1:3140`) with the production site URL set. Do not promote a v2 URL until a preview exists and the owner authorises release.

Every result is an **estimate**. Copy must say it is not tax, legal or financial advice. Do not invent percentiles, testimonials, partners, credentials or regulatory figures.

Safe to promote now: **no** for every v2 product in this file.

## How to read each product

- **Where it lives today:** local only
- **Preview:** not deployed
- **Production:** not deployed
- **Monetisation:** free tools and ads/consent as today; paid reports are not on sale

---

## Real salary hike calculator

| Field | Value |
|---|---|
| Name | Salary hike calculator |
| Verified URL | Local: `/salary-hike-calculator`. Intended: `https://www.salaryexit.in/salary-hike-calculator` (this URL already exists in production as the older hike tool) |
| User problem | A headline CTC hike is not the same as a change in monthly in-hand |
| Selling point | Shows take-home change, tax, PF and one-time pay, not only the CTC percentage |
| Verified worked example | Real in-hand Load example: monthly take-home **+₹12,892**; CTC ₹15 lakh to ₹18 lakh; card **+12.54%** change in monthly take-home, amounts hidden |
| Social hooks | “Your 23% CTC hike is not a 23% in-hand hike.” / “Check the take-home change before you celebrate the appraisal.” / “Headline salary and bank credit move by different amounts.” |
| Keywords | salary hike calculator; real salary hike; appraisal vs in-hand |
| CTA | Check your real hike |
| Sharing | Result card, PNG download, WhatsApp, LinkedIn, copy. Amounts hidden by default |
| Monetisation | Free. Optional existing Topmate review CTA if that flag is on |
| Limitations | One tax year; no waterfall; compare and “how much to ask” modes have no share card |
| Safe to promote | No — v2 rebuild is not on preview or production |

## Challenge a friend

| Field | Value |
|---|---|
| Name | Salary challenge |
| Verified URL | `/challenge` |
| User problem | People argue about which offer is better without the same assumptions |
| Selling point | Share a fictional scenario; the other person picks, then sees the working |
| Verified worked example | Option A left **₹21,343** more in year one. Rent of 40,000 flipped the winner to B by **₹2,42,657** |
| Social hooks | “Which offer actually wins after rent?” / “Pick first, then see the year-one cash.” / “Same CTC, different city, different winner.” |
| Keywords | salary comparison challenge; which salary is better |
| CTA | Try the challenge |
| Sharing | Scenario link plus result card |
| Monetisation | Acquisition only |
| Limitations | Fictional scenarios; recipient editing is limited |
| Safe to promote | No |

## Form 130 / Form 16 reconciliation

| Field | Value |
|---|---|
| Name | Form 130 (Form 16) reconciliation |
| Verified URL | `/form-16-reconciliation` |
| User problem | The TDS certificate and the payslips disagree, especially after a job change |
| Selling point | Line-by-line check of salary, deductions, tax and TDS, in the browser |
| Verified worked example | Illustrative run showed **₹1,50,800** payable and a **93%** match, with a result card |
| Social hooks | “Form 16 and payslip, same year, different numbers?” / “Check Form 130 before you file.” / “Two employers, one tax year, one shortfall.” |
| Keywords | Form 16 reconciliation; Form 130; Form 16 mismatch |
| CTA | Reconcile your certificate |
| Sharing | Result card; amounts hidden by default |
| Monetisation | Free |
| Limitations | Estimate only; not a filing; Tax Year 2026–27 |
| Safe to promote | No |

## Job-switch tax calculator

| Field | Value |
|---|---|
| Name | Job switch tax calculator |
| Verified URL | `/job-switch-tax-calculator` |
| User problem | Two employers in one tax year can leave TDS short |
| Selling point | Combines salary and TDS and shows whether tax may still be due |
| Verified worked example | Browser example: **0% TDS covered** (the example is built to show a shortfall, not a completed payment) |
| Social hooks | “Changed jobs? Your two Form 16s may not add up.” / “TDS from each employer is not the year’s tax.” / “See the shortfall before March.” |
| Keywords | job switch tax calculator; two employers tax; TDS shortfall |
| CTA | Check tax across employers |
| Sharing | Result card |
| Monetisation | Free |
| Limitations | Tax Year 2026–27; not for non-residents; personal worksheet PDF is a sample, not generated from the page |
| Safe to promote | No |

## Payslip analyser

| Field | Value |
|---|---|
| Name | Payslip analyser |
| Verified URL | `/payslip-analyser` |
| User problem | Payslip lines do not explain PF, tax or what reached the bank |
| Selling point | Reconcile earnings and deductions, including PDF import in the browser |
| Verified worked example | Load example: gross **₹1,25,000**, net **₹1,13,700**, three Matches, PF ceiling note |
| Social hooks | “Gross is not what reached the bank.” / “Match the payslip before you trust the CTC.” / “PF ceiling or full basic — check this month.” |
| Keywords | payslip analyser; salary slip explanation; payslip deductions India |
| CTA | Analyse a payslip |
| Sharing | No result card yet |
| Monetisation | Free. Paid detailed report is not on sale |
| Limitations | Browser-only; names are not fully masked; no offer-letter structure compare |
| Safe to promote | No |

## Salary vs city comparison

| Field | Value |
|---|---|
| Name | Salary vs city comparison |
| Verified URL | `/salary-city-comparison-calculator` |
| User problem | A higher CTC in another city may leave less after rent and moving costs |
| Selling point | Uses the person’s own costs; does not invent city averages |
| Verified worked example | Playwright passed the Pune example share flow. A rupee figure from that run was not re-copied into this handoff |
| Social hooks | “Same savings, different city, what CTC do you need?” / “Relocation cash is not a salary hike.” / “Compare two offers on surplus, not headline pay.” |
| Keywords | salary comparison between cities; relocation salary calculator |
| CTA | Compare two cities |
| Sharing | Result card |
| Monetisation | Free |
| Limitations | No carried data from offer comparison; detailed relocation report is not on the page |
| Safe to promote | No |

## Resignation runway

| Field | Value |
|---|---|
| Name | Resignation calculator |
| Verified URL | `/resignation-calculator` |
| User problem | People resign without knowing how many months savings and settlement will last |
| Selling point | Runway, stress cases and a duration-only share card; no quit advice |
| Verified worked example | Playwright passed Load example and share. Rupee figures were not re-copied here |
| Social hooks | “How many months can you last after notice?” / “Settlement cash is not a runway by itself.” / “Check the gap before the resignation mail.” |
| Keywords | resignation calculator; financial runway calculator India |
| CTA | Check your runway |
| Sharing | Duration-only card |
| Monetisation | Free |
| Limitations | Does not import the settlement calculator; does not tell anyone to quit |
| Safe to promote | No |

## Salary Wrapped 2026

| Field | Value |
|---|---|
| Name | Salary Wrapped 2026 |
| Verified URL | `/salary-wrapped/2026` |
| User problem | A year of salary is hard to see as one story |
| Selling point | Private year summary with a percentage-led card |
| Verified worked example | Playwright passed Load example, story steps and share. No national ranking is shown |
| Social hooks | “Your 2026 salary, without posting the rupees.” / “See the year as savings, tax and take-home.” / “A private wrap-up, not a leaderboard.” |
| Keywords | salary wrapped 2026; my year in salary |
| CTA | Sum up your 2026 salary |
| Sharing | One result card |
| Monetisation | Acquisition only |
| Limitations | Optional localStorage save; annual PDF is not a generated file from the page |
| Safe to promote | No |

## Salary negotiation pack

| Field | Value |
|---|---|
| Name | Salary negotiation calculator and pack |
| Verified URL | `/salary-negotiation` |
| User problem | People ask for a hike without a take-home target or a draft note |
| Selling point | Target, walk-away and draft messages, with a free printable pack |
| Verified worked example | Load example: **₹1,17,140** take-home today; card, copy email, print |
| Social hooks | “Know the take-home you are asking for.” / “Draft the note before the appraisal call.” / “A counter-offer is a cash question, not a CTC slogan.” |
| Keywords | salary negotiation email India; counter offer calculator |
| CTA | Prepare your negotiation |
| Sharing | Result card |
| Monetisation | Free printable pack. Paid pack is not on sale |
| Limitations | Deterministic templates; no paid download |
| Safe to promote | No |

## Salary benchmark (methodology page)

| Field | Value |
|---|---|
| Name | Salary benchmark India |
| Verified URL | `/salary-benchmark-india` |
| User problem | People want to know if an offer is fair, and most sites invent a percentile |
| Selling point | Affordability and a range the user trusts; no fabricated ranking |
| Verified worked example | Offer ₹14 lakh against the user’s ₹12–18 lakh range shown as **33% of that range**, labelled not a percentile. Survey off |
| Social hooks | “No percentile without a dataset.” / “Check the offer against a range you trust.” / “Affordability first, ranking never invented.” |
| Keywords | salary benchmark India; am I underpaid India |
| CTA | Check pay against a range |
| Sharing | Affordability card |
| Monetisation | None |
| Limitations | Do not market this as a percentile or “typical salary” tool |
| Safe to promote | No. Also unsafe to promote as a ranking even after deploy |

## Sample salary reports

| Field | Value |
|---|---|
| Name | Sample salary reports |
| Verified URL | `/salary-reports` |
| User problem | People want to see what a detailed report looks like before any purchase |
| Selling point | Nine fictional PDFs, downloadable, clearly labelled illustrative |
| Verified worked example | Sample salary breakdown: monthly take-home **₹1,17,140**, tax **₹1,36,112**, CTC ₹18,00,000. Browser download produced a PDF |
| Social hooks | “See a sample report before anything is for sale.” / “Fictional figures, real PDF layout.” / “Paid reports are not on sale yet.” |
| Keywords | salary report; job offer comparison report |
| CTA | Preview sample reports |
| Sharing | Page OG image; PDF download |
| Monetisation | Samples free. Checkout closed |
| Limitations | Do not imply a purchase is available |
| Safe to promote | No. If later promoted, say samples only and nothing is on sale |

## Labour code, EPF, Budget, structure, ESOP, government salary

These tools run locally, sit in the journeys, and passed Playwright share flows where a card exists. Worked rupee examples were not re-transcribed in this handoff.

| Name | URL | Share card | Safe to promote | Limitation to keep in copy |
|---|---|---|---|---|
| Labour code salary calculator | `/labour-code-salary-calculator` | Yes | No | Not a legal opinion on the wage definition |
| EPF calculator | `/epf-calculator` | Yes | No | Ceiling comparison; card percent can round |
| Budget 2027 salary calculator | `/budget-2027-salary-calculator` | Yes | No | No enacted 2027 slab change is claimed; what-if is labelled |
| Salary structure optimiser | `/salary-structure-optimiser` | Yes | No | Lawful structures only; not tax advice |
| ESOP and RSU calculator | `/esop-rsu-calculator` | No | No | Unsupported cases stay disabled |
| Government salary | `/government-salary` | Yes | No | 8th CPC is hypothetical; some allowances remain unverified |

## Recruiter demo

| Field | Value |
|---|---|
| Name | Recruiter salary breakdown demo |
| Verified URL | `/for-businesses/recruiter-demo` |
| User problem | Recruiters want a transparent offer explanation |
| Selling point | Browser demo and CSV of fictional offers; no candidate ranking |
| Verified worked example | Demo is present; a candidate rupee figure was not re-copied here |
| Social hooks | Do not run recruiter ads until the demo is on preview |
| Keywords | salary breakup generator for HR |
| CTA | Open the demo |
| Sharing | Page OG image; print, not a branded PDF file |
| Monetisation | Enquiry by email only. No recruiter billing |
| Limitations | No login, organisation or API access in the demo |
| Safe to promote | No |

## Products that must not be marketed as live

| Item | Why |
|---|---|
| Paid reports / checkout | Not on sale; order API returns 503 |
| Salary percentiles or intelligence reports | No observed dataset; `/salary-intelligence` is noindex and publishes nothing |
| Salary survey | Collection returns 503 |
| Partner placements | No approved partner; the slot is empty |
| Recruiter API | 503 unless the owner enables keys |
| Refunds of SalaryExit report payments | No SalaryExit report payment can be completed |

## Suggested first posts after a preview exists

Only after the owner authorises a preview URL, and only for tools marked working in `14-feature-reconciliation.md`:

1. Real hike vs in-hand, using the verified +₹12,892 example and the estimate disclaimer.
2. Form 130 / Form 16 mismatch, using the reconciliation tool.
3. Challenge a friend, using a fictional scenario link.

Do not attach a checkout link. Do not claim 2.0 is live on production.
