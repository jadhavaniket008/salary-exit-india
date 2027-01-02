# Current-state audit

Taken at the start of the programme (31 December 2026), before any change.

## Repository

- Next.js 16.2.1 App Router, React 19.2.4, TypeScript strict, Tailwind v4, Vitest.
- Calculators are pure functions in `lib/calculators/`, with client UI in `components/calculators/clients/`.
- Nearly every page is statically generated. No database, accounts or payment integration.
- Branch `feature/salaryexit-v2` was cut from `growth/m01-offer-review-funnel`.
- `graphify-out/GRAPH_REPORT.md` had an uncommitted change that belongs to the owner.

## Baseline

- 39 test files, 240 tests passing; `tsc --noEmit` clean.
- `npm run lint`: 137 problems already present.

## Existing monetisation and analytics

- AdSense slots (on unless `NEXT_PUBLIC_ENABLE_AD_SLOTS=false`), affiliate links behind a flag, a Topmate offer-review CTA behind a flag, a UPI support link, Brevo email capture.
- GA4 and/or Plausible behind a consent banner; Vercel Web Analytics.

## Problems found

Already present before this work:

- IndexNow can build a `www.www.` hostname.
- Content "last updated" dates disagree across three files.
- `/ctc-to-in-hand-calculator` is rendered per request, so `check:integrity` reports no generated HTML for it.
- `/for-businesses` is not in the sitemap.
- HRA pages applied the 50% limit to four cities only (fixed here).
- Gratuity showed no exemption for employers outside the Act and did not round part-years (fixed here).
- One salary page quoted the wrong Karnataka professional tax total (fixed here).

## Preserved

Production URLs, existing calculator routes, analytics identifiers, the Topmate, affiliate, embed and business pages, and the site design.
