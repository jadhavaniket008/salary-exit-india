# Architecture decisions

| # | Decision | Reason |
|---|---|---|
| 1 | Keep the existing stack; no new runtime dependency | Nothing needed one |
| 2 | Pure engines in `lib/financial/<area>/`; UI in `components/<area>/` | Testable without a browser |
| 3 | One tool registry (`lib/tools/registry.ts`) drives metadata, related links, hub list and sitemap | One place to add a route |
| 4 | One salary-package model (`lib/financial/salary/package.ts`) and one liability module (`lib/financial/tax/liability.ts`, includes surcharge) for new tools | No duplicate tax logic |
| 5 | Existing calculators keep their own engines | Avoid changing correct production behaviour |
| 6 | Personal inputs are calculated in the browser; scenario links carry only fixed ids | Privacy |
| 7 | Target searches use `smallestAmountMeeting` | Take-home dips just above rebate and surcharge thresholds, so plain binary search can overshoot |
| 8 | Payments use a provider interface and fail closed without a durable order store | No database exists |
| 9 | Recruiter API is off unless a flag and key hashes are set; rate limit is in memory | Pilot only |
| 10 | Feature flags in `lib/feature-flags.ts` | Unfinished or unapproved features stay off |

No database migrations. There is no database.
