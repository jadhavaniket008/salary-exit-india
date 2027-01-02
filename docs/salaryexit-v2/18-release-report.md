# 18 — SalaryExit 2.0 release report (1 January 2027, hardening)

**Recommendation: do not declare SalaryExit 2.0 ready for production. Do not deploy to production. Do not enable live payments.**

A private preview could not be created: GitHub write access and the specified Vercel team are unavailable to the current authenticated accounts. The portable patch is the delivery artefact until those permissions exist.

## 1. Integrated commit

The integration branch is `integration/salaryexit-v2-preview`. Functional hardening commit: `771bfbddfe31104c56da4981c998a70084ea8de9`. The portable patch is generated from the branch HEAD after this report is committed; that HEAD SHA is written to `SalaryExit-v2.SHA256.txt`.

Base for the patch: `origin/main` `e76071066d1857cdc76d3770e8a08507e3863653`.

Production hotfixes `4d237f9` and `e760710` are already merged. No force-push. `graphify-out/GRAPH_REPORT.md` was left uncommitted. `graphify update .` was not run.

## 2. Access

| Check | Result |
|---|---|
| GitHub | `ankitsstudiotech`; repo `jadhavaniket008/salary-exit-india`; `pull: true`, `push: false` |
| Vercel CLI | `ankitsstudiotech-2611`; only team `ankits-studio` is listed |
| Requested Vercel team | `anikets-projects-c8b8ce46` — CLI: specified scope does not exist. MCP `list_teams` returned no teams |
| `ankits-studio` | Not used |

Credentials, production settings and team ownership were not changed.

## 3. Feature completion matrix

See `14-feature-reconciliation.md`. Free local tools work. Percentiles, live survey, live payments, recruiter accounts and partner placements remain blocked or fail closed.

## 4. Financial verification

See `17-financial-audit.md`, `04-financial-source-register.md`, `docs/FORMULA_AUDIT.md`, `lib/calculators/FORMULAS.md`, and `tests/financial-hardening-boundaries.test.ts`.

| Area | Status |
|---|---|
| Gratuity | Covered rounding, non-covered half-month exemption, government fully exempt. Browser government case taxable ₹0 |
| Professional tax | MH, KA, WB from 1 Oct 2026, TG, Chennai, HR modelled. Unlisted states and earlier WB unmodelled |
| Senior slabs | Old-regime 60–79 nil ₹3L; 80+ nil ₹5L. New regime unchanged by age |
| HRA | TY 2026–27 eight 50% cities. Earlier-year Hyderabad 40% (₹2,40,000 on the ₹6L example) |
| Rebate / marginal relief | Boundary tests at ₹5L old and ₹12L new |
| Job-switch | Age bands wired, including super-senior |
| Benchmarking | Published averages only. No fabricated percentiles |

## 5. Test results

See `09-test-evidence.md`.

- TypeScript / production build: pass
- ESLint: pass
- Vitest: 767 passed
- Playwright: 311 passed, 1 skipped, 0 failed
- Integrity: pass
- Mobile: Playwright Pixel 7 and discovery 360/390 checks passed
- SEO crawl: 75 sitemap URLs, www canonicals
- Performance: recorded; some LCP observers still miss

## 6. Remaining defects

| Severity | Item |
|---|---|
| High for release | No preview URL; GitHub push and requested Vercel team blocked |
| High for production | Legal review before any paid sale; E-Commerce rules from 1 January 2027 |
| Medium | Freshness dates still disagree across guides, sitemap and JSON-LD fallback |
| Medium | IndexNow hostname check can produce `www.www.salaryexit.in` for apex URLs |
| Medium | Unlisted state PT, WB Apr–Sep 2026 PT, fixed-term one-year gratuity, unverified pay matrix |
| Low | HRA DA empty field is rejected; placeholder `0` is not accepted |
| Low | Homepage/salary-reports LCP observer sometimes records 0 |
| Low | Native share, GA4/Plausible dashboards, real-phone checks not done |

## 7. Commercial safety

Live payments, paid checkout, salary collection, business API and partnerships remain disabled. Survey is not collecting.

## 8. Preview or patch

No preview URL. Portable patch: `SalaryExit-v2.patch` in the repository root, generated with `git diff --binary --full-index --no-textconv --no-ext-diff` against `origin/main` `e76071066d1857cdc76d3770e8a08507e3863653`. `--no-textconv` is required on this Windows Git install because system `diff.astextplain` otherwise stores PDF fixtures as text. The patch is validated on a clean worktree at that base SHA. Base SHA, integrated HEAD and SHA256 are recorded in `SalaryExit-v2.SHA256.txt`. The patch and checksum files are not committed.

## 9. Production readiness

**Not ready.** Local hardening is complete enough for a private preview once write access exists. Production must stay on current main until an owner reviews the patch or preview.
