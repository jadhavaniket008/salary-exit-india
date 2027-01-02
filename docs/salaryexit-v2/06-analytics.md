# Analytics (verification notes)

Source of truth for event names and allowlisted parameters: `lib/analytics/events.ts`. Legacy calculator helpers in `lib/analytics/client.ts` remain for slug-based events (`calculator_slug`, offer comparison, monetisation CTAs).

## Rules (unchanged)

- Parameters are allowlisted; four-or-more-digit strings are dropped from `trackEvent` payloads.
- Salary amounts, employer names, emails and form contents are never sent through the v2 layer.
- `once` deduplicates per page load inside `trackEvent`.

## E2E catalogue (observed in Playwright, 1 Jan 2027)

With stubbed `window.gtag` / `window.plausible` and `NEXT_PUBLIC_ENABLE_CONSENT_BANNER` as built:

| Surface | Events observed after realistic use |
|---|---|
| Calculator pages (`SharedVisitTracker`) | `calculator_view` (deferred ~1.5s after load) |
| First input change | `calculator_started` |
| Valid result / submit | `calculator_use` |
| City / regulatory examples | `scenario_loaded`, `scenario_compared` where applicable |
| Challenge | `challenge_started`, `challenge_answered`, `challenge_result_viewed`, `scenario_loaded` from URL or picker |
| Share panel | `result_card_generated`, `result_card_downloaded`, `share_intent`, `share_action_completed` (copy / native) |
| Shared UTM link (`utm_source=share`) | `shared_scenario_visit` in addition to `calculator_view` |
| Salary wrapped story | `report_downloaded` only when print is clicked (not exercised in card tests) |

Distinctive input `1234567` did not appear in any captured payload in `e2e/analytics.spec.ts`. When the consent banner build flag is `true`, no events were recorded until analytics consent was written to `localStorage` and `salaryexit-consent-updated` fired.

## Not verified here

- GA4 DebugView, Plausible dashboards, or production measurement IDs.
- Events emitted only through `lib/analytics/client.ts` on calculators that still use legacy helpers alongside v2 `trackEvent`.

## Automation

- Unit: `tests/sharing-analytics.test.ts` (dedupe, canonical tool ids).
- E2E: `e2e/analytics.spec.ts` (payload hygiene, consent gating when banner build is enabled).

Rebuild for consent e2e: `$env:NEXT_PUBLIC_ENABLE_CONSENT_BANNER="true"; npm run build` before `npm run test:e2e`.