# Test evidence (1 January 2027, release hardening)

Evidence is local on `integration/salaryexit-v2-preview`. Production was not changed. Preview deployment was not obtained.

| Command | Result |
|---|---|
| `npm test` | 74 files, 767 tests passed |
| `npm run lint` | Clean. No blanket suppressions |
| `npm run build` | Succeeded. TypeScript clean. 280 static pages. `/ctc-to-in-hand-calculator` is static (`○`) |
| `npm run check:integrity` | Passed: 134 pages, 13 calculators, 37 salary-enough pages |
| Playwright (`e2e/payments-web-server.mjs` on 3133, `E2E_BASE_URL` unset) | 312 tests, 311 passed, 1 skipped, 0 failed (4.9 min) |

Verification build used process overrides `NEXT_PUBLIC_ENABLE_CONSENT_BANNER=true` and `NEXT_PUBLIC_SITE_URL=https://www.salaryexit.in`. Those overrides were not written into `.env.local`.

## Skipped tests

| Test | Why it skipped |
|---|---|
| `e2e/form130.spec.ts` “fits a 360px screen” on the **desktop** project | Intentional. The check is mobile-only (`test.skip` unless the Playwright project is `mobile`). The same test passed on the Pixel 7 project. |
| Consent-banner analytics | Did **not** skip on this run. Desktop and mobile both waited up to 8s for “Cookies & privacy choices” and then asserted that events stay silent until consent. |

Vitest has no skipped cases in the 767-test run.

## Local production crawl (`http://127.0.0.1:3140`)

Saved in `docs/salaryexit-v2/evidence/crawl-local-hardening-2027-01-01.txt`.

- Listed routes returned 200.
- Homepage canonical `https://www.salaryexit.in`.
- Sitemap 75 URLs, no localhost or preview hosts.
- Checkout and `/salary-intelligence` are noindex and absent from the sitemap.
- Survey POST/aggregates 503; GET `/api/survey` 404; payment order 503 `payments_disabled`; recruiter API 503 `api_disabled`.

## Instagram and 404 recovery

| Path | Result |
|---|---|
| `/offer?utm_source=instagram` | 307 to `/offer-comparison-calculator?utm_source=instagram` |
| `/offer%EF%BF%BD?utm_source=instagram` | 307 to the same destination |
| `/offer-comparison-calculator` | 200 |
| `/offer-comparison-calculator%EF%BF%BD?utm_source=instagram` | 307, query preserved |
| `/unknown%EF%BF%BD` | 404 HTML: “We couldn’t find that page”, with calculator shortcuts |

The IndexNow key is no longer served by a root `[param]` route handler. That handler had been returning a plain-text 404 for every unknown single-segment URL.

## Browser flows checked on the local production build

- CTC `?example=12l-gross`: gross ₹12,00,000, Basic+DA ₹5,40,000, in-hand ₹96,792, disclaimer and share card.
- HRA Tax Year 2026–27, Hyderabad: 50% cap ₹3,00,000. After switching to up to AY 2026–27 and recalculating: 40% cap ₹2,40,000.
- Gratuity, government, ₹1,00,000 × 20 years: gross ₹11,53,846, taxable ₹0.
- Salary calculator shows age band and state professional-tax fields.
- Job-switch tax: resident under 60, 60–79, 80 or older, and non-resident.
- Benchmark ₹45,000 vs published average ₹22,698.65: “This is not a percentile…”. Survey off.
- Payslip Load example: gross ₹1,25,000, net ₹1,13,700.
- Sample salary-breakdown PDF download: `%PDF-1.7`, 18,263 bytes.
- Checkout: “Paid reports are not on sale”.
- Calculators hub lists the eight journeys.

## Performance

`docs/salaryexit-v2/evidence/perf-hardening-local.json`: 390px, 4× CPU, median of 3, third party blocked. CLS 0 or 0.001 on measured routes. Homepage and salary-reports FCP/LCP recorded as 0 on this run because the paint observer missed; do not treat that as a speed-up.

## Not verified

- Full WCAG 2.2 AA audit.
- Native share on a real phone.
- GA4 DebugView and Plausible dashboards.
- Razorpay against the real service.
- Preview or production URLs for v2 tools.
