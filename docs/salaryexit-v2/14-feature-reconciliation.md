# 14 — Feature reconciliation (1 January 2027)

Audited against the original SalaryExit 2.0 master prompt, then the 1 January 2027 release-hardening pass on `integration/salaryexit-v2-preview`. Evidence is local: Vitest, Playwright, a production `next start` on port 3140 with `NEXT_PUBLIC_SITE_URL=https://www.salaryexit.in`, and browser checks of the main flows. Nothing in this file is live on `https://www.salaryexit.in`.

Status meanings:

- `WORKING`: a user can complete the requested job on the local production build. Remaining polish is listed.
- `PARTIAL`: the product exists, but a named requirement is still missing.
- `BLOCKED`: the remaining work needs an owner decision, credential, dataset, legal review or signed partner.
- `NOT_BUILT`: the requested capability is absent.

Landing pages, disabled buttons, placeholders and informational copy are not treated as completed products.

Production host for every URL below is intended to be `https://www.salaryexit.in`. Local evidence used `http://127.0.0.1:3140`. There is no preview URL.

## Headline: the 21 named features

| # | Feature | Status | Local URL | Biggest remaining gap |
|---|---|---|---|---|
| 1 | Real salary hike calculator | PARTIAL | `/salary-hike-calculator` | No waterfall; compare and required modes have no share card or CSV; one tax year |
| 2 | Anonymous result cards | WORKING with gaps | Many calculators | Payslip, ESOP/RSU, gratuity, leave, notice, settlement have no card |
| 3 | Downloadable PNGs | WORKING | Same | Playwright checked dimensions; not tried on a real phone |
| 4 | Native mobile sharing | PARTIAL | Share panel | Web Share and fallbacks exist; a real phone share sheet was not exercised |
| 5 | Challenge a friend | WORKING | `/challenge` | Recipient may edit rent and payout %, not every salary input |
| 6 | Prefilled fictional scenarios | PARTIAL | Hike and challenge `?scenario=` | Other tools use Load example, not a shareable example URL |
| 7 | Salary Wrapped | PARTIAL | `/salary-wrapped/2026` | One share card; annual PDF is not a generated file from the page |
| 8 | Salary vs city simulator | PARTIAL | `/salary-city-comparison-calculator` | No data carry-over; detailed report not wired to the page |
| 9 | Resignation runway | PARTIAL | `/resignation-calculator` | Settlement figures are not imported; paid-style report not wired |
| 10 | Job-switch tax calculator | PARTIAL | `/job-switch-tax-calculator` | Tax Year 2026–27 only |
| 11 | Form 122 and Form 124 | PARTIAL | `/salary-updates/…` | No tax-year selector; Form 122 is not prefilled from the calculator |
| 12 | Payslip analyser | PARTIAL | `/payslip-analyser` | No share card; paid report not wired; no offer-letter structure compare |
| 13 | Salary benchmarking | BLOCKED for percentiles | `/salary-benchmark-india` | No dataset; no percentile, ranking or “typical” pay |
| 14 | Anonymous salary contributions | BLOCKED | `/salary-benchmark-india` + `/api/survey` | Collection fails closed: 503 without flag, database and secret |
| 15 | Automated paid reports | PARTIAL | `/salary-reports`, `/checkout` | Samples download; checkout fails closed; most tools do not generate a personal PDF |
| 16 | Salary negotiation pack | PARTIAL | `/salary-negotiation` | Free copy and print exist; paid pack is not on sale |
| 17 | Recruiter tools | PARTIAL | `/for-businesses/recruiter-demo` | Demo and CSV only; no organisations, roles or branded PDF file |
| 18 | Business API | PARTIAL | `/for-businesses/api`, `POST /api/v1/salary-breakdown` | Off by default (503); in-memory rate limit; no tenant isolation |
| 19 | Contextual partnerships | BLOCKED | Mounted, renders nothing | `PARTNERS` is empty; no signed partner |
| 20 | Salary intelligence infrastructure | PARTIAL | `/salary-intelligence` (noindex) | Five templates and suppression exist; no observed cohort, so nothing is published |
| 21 | Complete analytics instrumentation | PARTIAL | Site-wide allowlist | `result_explanation_open` is declared and never emitted; enquiry is mailto; GA4/Plausible dashboards unverified |

Form 16 / Form 130 reconciliation was a missing job-switch requirement. It is now a separate working tool at `/form-16-reconciliation`.

## Cross-cutting release gates

| Gate | Result |
|---|---|
| Vitest | 74 files, 767 tests passed |
| Playwright | 312 tests, 311 passed, 1 skipped, 0 failed (4.9 min). Skip: Form 130 360px check on the desktop project only |
| `npm run build` | 280 static pages, TypeScript clean. Verification build used process overrides for consent banner and `https://www.salaryexit.in` |
| Local crawl | Listed routes 200; homepage canonical `https://www.salaryexit.in`; sitemap 75 URLs, no bad hosts; checkout and intelligence absent from sitemap; robots Host `www.salaryexit.in` |
| Fail-closed APIs | Survey 503; payment order 503 `payments_disabled`; recruiter API 503 `api_disabled`; checkout copy “Paid reports are not on sale”, no test mode |
| `npm run check:integrity` | Passed: 134 pages, 13 calculators, 37 salary-enough pages. CTC to in-hand is prerendered |
| Lint | Clean |
| Preview deployment | Blocked. GitHub `ankitsstudiotech` has pull only. Vercel CLI is logged in as `ankitsstudiotech-2611`; team `anikets-projects-c8b8ce46` is not in the accessible scope. `ankits-studio` was not used |
| Production deploy | Not done, and not authorised |
| Live payments | Disabled. Live keys refused unless `PAYMENTS_LIVE_MODE_ENABLED=true` |

Financial correctness is recorded in `17-financial-audit.md`. Remaining disclosed limits: fixed-term one-year gratuity; West Bengal PT before 1 October 2026; unlisted state PT; unverified government pay matrix.

## 1. Real salary hike calculator

- **Route:** `/salary-hike-calculator`
- **Status:** PARTIAL
- **Evidence:** Browser Load example in Real in-hand mode: take-home change **+₹12,892**; CTC ₹15L → ₹18L; result card **+12.54%** change in monthly take-home, amounts hidden, CTA `salaryexit.in/salary-hike-calculator`. Headline share card used in Playwright: **23.46%**. Download PNG, Share, WhatsApp, LinkedIn and Copy were present. Playwright share flow passed on desktop and mobile.

| Requirement | Status | Notes |
|---|---|---|
| Keep quick hike-% mode | WORKING | Same URL |
| Modes A–E | PARTIAL | All five modes exist. Switch-offer inputs are thinner than Real in-hand |
| Salary, PF, regime, PT, expenses, inflation, one-time pay | WORKING | |
| Tax year selector | NOT_BUILT | Pinned to Tax Year 2026–27 |
| Real growth `(1+n)/(1+i)-1` and variable scenarios | WORKING | Engine tests |
| Waterfall or old-vs-new breakdown | PARTIAL | Bar list of revised monthly fixed gross |
| Share card and CSV | PARTIAL | In-hand and headline modes; compare and required modes have neither |
| Fictional `?scenario=` URLs | WORKING | Validated IDs only |

## 2–4. Sharing: cards, PNG, native share

- **Status:** WORKING with gaps
- **Evidence:** `e2e/sharing-flows.ts` covers 21 flows, including job-switch tax, Form 16, EPF and negotiation. Playwright wrote portrait, story and social PNGs under `docs/salaryexit-v2/evidence/cards/`. Amounts are hidden by default. Cards carry the estimate label and a tool URL. EPF Playwright wage at the PF ceiling makes the employee share round to 0% on the card; that is a test-input artefact, not a leak of the secret amount.

| Requirement | Status | Notes |
|---|---|---|
| One share engine | WORKING with gaps | `ShareResultPanel` / `CalculatorShare`. Payslip, ESOP/RSU, gratuity, leave, notice and settlement have no card |
| 1080×1350, 1080×1920, 1200×630 | WORKING | Playwright dimension checks |
| Hide exact rupee amounts by default | WORKING | Optional all-or-nothing inclusion, not per-value |
| Native Web Share with fallbacks | PARTIAL | Buttons present; real phone unverified |
| Never claim a recipient posted | WORKING | |
| Shared visit with scenario + UTM | WORKING | Challenge recipient URL showed the shared-tool note |
| 1200×630 as the page `og:image` | PARTIAL | Result cards are downloads. Page OG images are separate files |

## 5. Challenge a friend

- **Route:** `/challenge`
- **Status:** WORKING
- **Evidence:** Recipient URL with scenario and UTM. Option A match. Option A left **₹21,343** more in year one. Changing rent to 40000 flipped the winner to B by **₹2,42,657**. Reset restored the original figures. No fake vote counts.

Remaining: salary and bonus on the scenario are not freely editable; only rent and payout % were exercised.

## 6. Prefilled and saved scenarios

- **Status:** PARTIAL
- **Evidence:** Hike and challenge accept validated `?scenario=` IDs. Share URLs strip private query data. Other tools have Load example. Server-saved scenarios were optional and were not built.

## 7. Salary Wrapped

- **Routes:** `/salary-wrapped`, `/salary-wrapped/2026`
- **Status:** PARTIAL
- **Evidence:** Playwright share flow passed after Load example and the story steps. No national ranking.

Remaining: one card; print/PDF is not a generated downloadable annual file from the page.

## 8. Salary vs city simulator

- **Route:** `/salary-city-comparison-calculator`
- **Status:** PARTIAL
- **Evidence:** Playwright share flow passed after the Pune example. Inputs are user-supplied. No invented city averages.

Remaining: household type is a label; examples are not addressable URLs; offer comparison and reverse salary are links, not carried data; `buildRelocationReport` is not on the page.

## 9. Resignation runway

- **Route:** `/resignation-calculator`
- **Status:** PARTIAL
- **Evidence:** Playwright share flow passed after Load example. Duration-only card. Engine tests cover zero, negative and delayed cases. The page does not advise quitting.

Remaining: no import from the settlement calculator; resignation-readiness report is a fictional sample, not generated from the user’s inputs.

## 10. Job-switch tax calculator

- **Route:** `/job-switch-tax-calculator`
- **Status:** PARTIAL
- **Evidence:** Browser result: **0% TDS covered** on the example. Playwright share flow passed. Form 122 / 124 pages are linked. Checklist download exists.

Remaining: Tax Year 2026–27 only; non-resident and senior old-regime cases are unsupported and disclosed; personal job-switch PDF is not generated from the page.

## 11. Form 122, Form 124 and salary updates

- **Routes:** `/salary-updates`, `/salary-updates/previous-employer-declaration-form-122`, `/salary-updates/investment-proof-form-124`
- **Status:** PARTIAL
- **Evidence:** Pages render, have OG images, and sit in the Change jobs / Plan taxes journeys.

Remaining: no applicable tax-year selector; Form 122 is not prefilled from `/job-switch-tax-calculator`.

## 11a. Form 130 / Form 16 reconciliation

- **Route:** `/form-16-reconciliation`
- **Status:** WORKING
- **Evidence:** Browser: **₹1,50,800** payable on the example, **93%** match, Create result card. Playwright share and Form 130 specs passed. Sitemap includes the route.

This closes the earlier “no reconciliation feature” gap. It remains an estimate, not a filing.

## 12. Payslip analyser

- **Route:** `/payslip-analyser`
- **Status:** PARTIAL
- **Evidence:** Browser Load example: gross **₹1,25,000**, net **₹1,13,700**, three Matches, PF ceiling note. PDF and OCR import are covered by Playwright. Processing stays in the browser. No share card.

Remaining: no comparison against an offer-letter CTC structure; no personal paid PDF from the page.

## 13. Salary benchmarking

- **Route:** `/salary-benchmark-india`
- **Status:** BLOCKED for percentiles; methodology page WORKING
- **Evidence:** Browser ₹45,000 monthly vs published PLFS average ₹22,698.65. Copy: “This is not a percentile and not a statement that you are underpaid or overpaid.” Survey off. Illustrative offer range comparison remains labelled not a percentile.

Percentiles, median and “am I underpaid” rankings stay unpublished until a licensed or otherwise suitable dataset exists. Inventing one is forbidden.

## 14. Anonymous salary contributions

- **Status:** BLOCKED for live collection; infrastructure present
- **Evidence:** `/api/survey` returned 503: “The salary survey is not collecting responses.” `SurveyForm` renders only when `getSurveyGate().enabled`. Gate requires the public flag, `DATABASE_URL`, `SURVEY_TOKEN_SECRET` (≥32) and migrations.

Remaining before any collection: hosted Postgres, consent wording review, retention, abuse controls, and an owner decision to collect.

## 15. Automated paid reports and payments

- **Routes:** `/salary-reports`, `/checkout`
- **Status:** PARTIAL
- **Evidence:** Nine Download PDF buttons. First sample download produced a `%PDF-1.7` file. Sample PDFs live in `docs/salaryexit-v2/samples/`. Checkout is noindex, copy “Paid reports are not on sale”. Order API 503 `payments_disabled`. Payments library, webhooks, entitlements and a test-mode checkout exist and fail closed. Live collection was not enabled.

Remaining: hosted database, Razorpay test account, legal review of E-Commerce rules in force from 1 January 2027, GST and refund terms. Most calculators do not build a personal PDF. Sales stay off.

## 16. Salary negotiation pack

- **Route:** `/salary-negotiation`
- **Status:** PARTIAL
- **Evidence:** Browser Load example: **₹1,17,140** take-home today; Create result card; Copy email; Print / save as PDF. Paid pack copy says it is not on sale.

Remaining: optional AI enhancement was not requested as mandatory and is not built. Paid download is not sellable.

## 17–18. Recruiter demo and business API

- **Routes:** `/for-businesses/recruiter-demo`, `/for-businesses/api`
- **Status:** PARTIAL
- **Evidence:** API returned 503 `api_disabled`. API docs are noindex.

Remaining: authentication, organisations, roles, audit log, durable rate limits, branded PDF file, enquiry form (current path is mailto). `/for-businesses` itself is indexable and still absent from the sitemap (pre-existing).

## 19. Contextual partnerships

- **Status:** BLOCKED
- **Evidence:** `PartnerPlacement` is mounted on `CalculatorPageLayout` and `ToolPageShell`. It renders nothing while `PARTNERS` is empty.

A placement appears only after the owner approves a partner record. No fake partner was added.

## 20. Salary intelligence

- **Route:** `/salary-intelligence`
- **Status:** PARTIAL
- **Evidence:** Page 200, `noindex, nofollow`, absent from sitemap. Copy states there is no percentile, average or ranking. Five templates exist in `lib/intelligence/reports.ts`. Groups below 30 records are suppressed. See `19-salary-intelligence.md`.

Nothing is published because there is no observed cohort.

## 21. Analytics

- **Status:** PARTIAL
- **Evidence:** Allowlist and consent gating exist. Playwright analytics, including consent gating on desktop and mobile, passed on the consent-on verification build.

Remaining: `result_explanation_open` is declared and never emitted; `business_enquiry_submitted` does not exist because enquiry is mailto; GA4 and Plausible dashboards were not opened; checkout events exist in code but cannot be observed on a live sale.

## Cross-cutting items from the master prompt

| Requirement | Status | Evidence |
|---|---|---|
| Discoverability by journey | WORKING locally | Homepage shows eight journeys; Change jobs includes Form 130; Playwright discovery passed |
| Search includes new tools | WORKING | `site-search-index.ts` reads `TOOL_REGISTRY` |
| SEO: canonical, sitemap, robots | WORKING locally with production site URL | Crawl 1 January 2027 |
| Freshness dates | PARTIAL | Guides display 24 June 2026; sitemap uses 1 July 2026; JSON-LD fallback is 15 March 2026 |
| Privacy, terms, refund | PARTIAL | Refund page exists and states sales are off; legal review still required |
| Performance | Recorded locally | `perf-after-local.json`: 390px, 4× CPU, median of 3. CLS 0 or 0.003 on measured routes. `/calculators` JS is heavier than the production-main baseline |
| Integration and e2e | WORKING locally | Vitest 767; Playwright 311 passed, 1 intentional skip |
| WCAG 2.2 AA full audit | NOT_BUILT | Labels and 360px checks only |
| Hindi / Hinglish for new tools | NOT_BUILT | |
| Data carry-over between tools | NOT_BUILT | Links only |
| Multiple tax years in v2 tools | NOT_BUILT | |

## What this reconciliation does not claim

- SalaryExit 2.0 is not ready to release.
- No preview or production URL was verified for the new tools.
- Production `https://www.salaryexit.in` still serves the previous site, including the older HRA four-city copy until a hotfix ships.
- Paid reports, survey collection, percentiles, recruiter accounts and partner placements are not completed commercial products.
