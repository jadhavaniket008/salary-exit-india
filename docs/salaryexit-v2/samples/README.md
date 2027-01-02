# Report PDF samples (illustrative QA)

All figures are **fictional**. Report date on every file: **31 December 2026** (`2026-12-31`). Tax year on every page: **Tax Year 2026–27 (FY 2026–27)** with rules version `report-1.0 · FY2026_27 · PF 2026-09-17`.

Regenerate committed PDFs:

```bash
npx tsx docs/salaryexit-v2/samples/generate.ts
```

Visual review (PNG artefacts — **not committed**):

```bash
node docs/salaryexit-v2/samples/render-pages.mjs docs/salaryexit-v2/samples <out-folder> --sheet
```

Print-path review (`report.css` + Chromium `page.pdf()` — outputs under `qa-print-preview/`, **not committed**):

```bash
E2E_PORT=3132 node docs/salaryexit-v2/samples/print-preview.mjs
```

## Nine on-page samples (`template-*.pdf`)

These match the nine blocks on `/salary-reports`. Each can be downloaded in the browser (free).

| File | Fictional inputs (summary) | QA checks |
| --- | --- | --- |
| `template-salary-breakdown.pdf` | CTC ₹18,00,000, variable ₹1,80,000, **new** regime | Visual: 2 pages, ₹ glyph, bars inside margins. Figures: monthly take-home **₹1,17,140**, tax **₹1,36,112**. Tax year on cover + footers. |
| `template-appraisal.pdf` | CTC ₹14L → ₹16.1L (+15%), **new** regime | Visual: 2 pages, before/after table, monthly bars. Figures: take-home change **+₹8,822**. |
| `template-offer-comparison.pdf` | Offer A ₹22L vs B ₹21L, **new** regime | Visual: 2 pages, side-by-side table + charts. Figures: highest take-home **Offer B** (₹1,42,054/mo). |
| `template-resignation-readiness.pdf` | Savings ₹4.5L, expenses ₹70k/mo, settlement lines | Visual: 2 pages, expense bars. Figures: net settlement **₹1,05,000**, runway **7.9** months. |
| `template-payslip-explanation.pdf` | Dec 2026 payslip; gross ₹1,25,000, net **₹1,13,500** | Visual: 2 pages, earnings/deductions tables + bars. Net matches slip. |
| `template-relocation.pdf` | Take-home ₹1L → ₹1.25L, moving costs ₹75k | Visual: 2 pages, city comparison table. Figures: surplus change **+₹8,000/mo**, recovery **10** months. |
| `template-job-switch-tax.pdf` | Two employers + ₹20k other income, **new** regime | Visual: 2 pages. Figures: combined tax **₹1,96,560**, balance due **₹1,16,560** (hand-checked). |
| `template-negotiation-pack.pdf` | Same engine input as `/salary-negotiation` example | Visual: **4** pages, scenarios + email drafts, closing limitations on p4. |
| `template-annual-summary.pdf` | Apr–Dec 2026 totals | Visual: 2 pages. Figures: net received **₹10,77,000**. |

## Paid-catalogue shapes (`product-*.pdf`)

**Not downloadable from the live site** (catalogue items are `not-on-sale`). These PDFs exist only as offline QA for post-payment rendering.

| File | Fictional inputs | QA checks |
| --- | --- | --- |
| `product-salary-report.pdf` | CTC ₹24L, variable ₹2.4L, **old** regime, full-basic PF, PT ₹2,400 | 2 pages; monthly take-home **₹1,24,736**; tax year present. |
| `product-offer-report.pdf` | Three offers (₹30L / ₹27L / ₹28.5L), **new** regime | 2 pages; three-offer table; charts readable. |
| `product-negotiation-pack.pdf` | Extended negotiation example (old regime, competing offer ₹23.5L) | 4 pages; drafts + checklist; tax year on all pages. |

## Layout stress (`stress-*.pdf`)

| File | Stress | QA checks |
| --- | --- | --- |
| `stress-long-payslip.pdf` | 45 earning lines, unbroken pay-period label, huge amounts | **5** pages; continued headers; pay-period wraps (no overlap); rows not split mid-line (vitest + visual p1–p5). |
| `stress-huge-values.pdf` | `MAX_AMOUNT` (₹10,00,00,00,000), long offer labels | **3** pages; amounts stay inside margins. |
| `stress-unsupported-text.pdf` | Devanagari, emoji, Zürich, Greek/Cyrillic labels | **2** pages; `[unsupported text]` placeholders + closing note; Latin extended chars print. |

## Paid vs free download

- **Free:** All nine `/salary-reports` samples — **Download PDF** (lazy-loaded `renderReportPdf` in the browser) plus print.
- **Not free:** Catalogue salary/offer/negotiation **paid** reports — no checkout, no download button anywhere. `/salary-negotiation` user pack is **print only** (e2e asserts no Download PDF). Product PDFs in this folder are engineer-generated only.

## Automation run (1 Jan 2027, worktree `wt/reports`)

| Check | Result |
| --- | --- |
| `npm test` | **596+** passed; `tests/reports-pdf.test.ts` includes `assertNoHorizontalOverlap` on all nine templates + stress offer comparison |
| `npm run build` | OK (TypeScript via Next) |
| `npm run lint` | **129** pre-existing errors (none in `e2e/reports.spec.ts` or `docs/salaryexit-v2/samples/`) |
| `E2E_PORT=3132 npx playwright test e2e/reports.spec.ts` | **12** passed (desktop + mobile + iOS UA save path) |
| `print-preview.mjs` | **9/9** OK |
| `renderReportPdf` | Node: vitest + `generate.ts`. Browser: Playwright downloads + lazy `import("@/lib/reports/pdf")` in `DownloadPdfButton` (fonts load on first click, 2 `.ttf` requests). |

## Evidence paths (local, not committed)

- Contact-sheet PNGs: render with `render-pages.mjs --sheet`
- Per-page PNGs: same script without `--sheet`
- Print previews: `docs/salaryexit-v2/samples/qa-print-preview/*.pdf`