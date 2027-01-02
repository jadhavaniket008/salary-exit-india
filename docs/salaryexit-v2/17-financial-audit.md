# 17 — Financial correctness audit (completed 1 January 2027)

Scope: **existing** SalaryExit calculators and published content for **Tax Year 2026-27** (1 Apr 2026 – 31 Mar 2027), against official primary sources. No new features. Estimate-only product disclaimers unchanged.

Evidence in code: `tests/financial-audit-calculators.test.ts` (15 cases), `tests/financial-audit-content.test.ts` (10 cases), plus full Vitest (600 tests on 2027-01-01).

---

## Verified and fixed (with official sources)

| Area | Source | Old behaviour / copy | New behaviour / copy |
|------|--------|----------------------|----------------------|
| **New-regime slabs, std deduction ₹75k, §156 rebate + marginal relief** | [Income-tax rates TY 2026-27](https://wm.incometaxindia.gov.in/w/%E2%80%8Btax-rates-2); Income-tax Act 2025 s.202, s.156 | Slab math already matched; LPA/salary-enough prose quoted wrong tax and in-hand bands | Figures aligned; e.g. 14 LPA tax **₹81,900** (was ~₹1.05–1.12L range); 13 LPA **₹26,000** with marginal relief |
| **Surcharge + surcharge marginal relief** | Same rates page; Act surcharge schedule | `liability.ts` had bands but **user-facing calculators omitted surcharge** (e.g. ₹60L gross tax understated by ~₹1.41L) | Wired through `surcharge.ts` + shared liability; new regime capped at **25%** surcharge |
| **Old-regime professional tax deduction** | Act 2025 s.19(1) Table Sl. 1 | PT reduced cash but not old-regime taxable (12L gross: tax **₹1,63,800** vs **₹1,63,020**) | PT passed into old-regime package deductions |
| **Reverse salary / target in-hand** | Non-monotonic take-home above rebate (derived) | Bisection could return **₹13.48L** gross for ₹1.03L/month target | `smallestAmountMeeting` → **₹12,74,500** gross (first crossing) |
| **HRA 50% cities** | IT Rules 2026, Rule 279 (eight specified cities) | Copy listed **four** metros only | Mumbai, Delhi, Kolkata, Chennai, **Hyderabad, Pune, Ahmedabad, Bengaluru** named in UI/guides; `hra.ts` metro flag unchanged (50% bucket) |
| **Maharashtra PT** | [mahagst.gov.in Profession Tax](https://mahagst.gov.in) | **₹2,400/year** in guides | **₹2,500/year** (₹200×11 + ₹300) |
| **Leave encashment exemption ceiling** | Act 2025 s.19 / Sch. (earlier 10(10AA)) | Wording implied **“average of last 10 months”** alone | Statutory test: **10 months' salary** (among four limbs); calculator editorial corrected |
| **New regime default** | Finance Act / s.202 default from FY 2023-24 | “FY 2024-25 onwards” on CTC page | **since FY 2023-24** |
| **EPF wage ceiling Sep 2026** | PIB + EPFO FAQ | Already modelled in `pf.ts` | Re-verified; TY split unchanged |

---

## Hardening pass (1 January 2027, evening)

| Area | Source | Behaviour |
|------|--------|-----------|
| **Senior / super-senior old-regime slabs** | [Income Tax Department tax rates TY 2026-27](https://wm.incometaxindia.gov.in/w/tax-rates-3); Finance Bill 2026 memorandum | Default remains under 60. Optional age band uses nil to ₹3L (60–79) or ₹5L (80+). New-regime slabs unchanged by age. |
| **State professional tax** | MahaGST Schedule I; Karnataka PT FAQ and Act 33 of 2025; Kolkata Gazette 1607-F.T. 16 Sep 2026; Telangana CT schedule; Greater Chennai Corporation press release 4 Aug 2026; Haryana memo 1657/ST-1 | State schedule engine for MH, KA, WB from 1 Oct 2026, TG, Chennai, HR. Unlisted states are not treated as ₹0. West Bengal April–September 2026 previous schedule is not auto-totalled. Default annual field remains ₹2,500 (Maharashtra top slab). |
| **Gratuity** | Payment of Gratuity Act s.4; Income-tax Act 2025 s.19 | Part-year rounding and non-covered half-month exemption were already in the engine. Government gratuity is now treated as fully exempt. Fixed-term one-year eligibility remains a disclosed exception, not a separate formula. |
| **HRA tax year** | IT Rules 2026 Rule 279; earlier rule 2A four-city list | Calculator defaults to Tax Year 2026–27 eight cities. Earlier-year option uses 40% for Hyderabad, Pune, Ahmedabad and Bengaluru. |
| **Rebate / marginal relief** | s.156 | Boundary tests at ₹5,00,000 / ₹5,00,001 (old) and ₹12,00,000 / ₹12,00,001 (new). Old regime has no 87A-style marginal relief above ₹5L. |
| **Job-switch tax** | Same liability engine | Senior old-regime slabs are now calculated. Non-resident remains unsupported. |
| **Benchmarking** | PLFS published means | Averages are not converted to percentiles. Incompatible measures are refused. |

## Verified — behaviour intentionally unchanged

| Area | Reason |
|------|--------|
| **Government pay matrix** | G.S.R. 592(E) entry pay read only on secondary host — **unverified**; govt calculator unchanged. |
| **Unlisted state PT** | Delhi, Uttar Pradesh, Gujarat and other states were not given an engine total without a primary schedule captured in this pass. Users enter payslip PT. |

---

## Regression tests (hand-expected values in comments)

- **Surcharge:** ₹60L → **₹15,52,980** tax; ₹50.85L → **₹11,33,600** with marginal relief; ₹1.5Cr → 15% surcharge line; ₹6Cr old **₹2.53Cr** vs new **₹2.28Cr** tax.
- **PT deduction:** ₹12L old-regime taxable **₹11,47,500**, tax **₹1,63,020**.
- **Reverse salary:** ₹1.03L/month → gross **₹12,74,500**.
- **Content:** LPA tax strings; salary-enough in-hand **₹80,100 / ₹1,13,700 / ₹2,07,100**; old-vs-new ₹18L example **₹1,50,800** vs **₹2,37,120**.

---

## Documentation updates

- `lib/calculators/FORMULAS.md` — surcharge, HRA eight cities, PT in old regime.
- `docs/FORMULA_AUDIT.md` — surcharge and PT columns.
- `docs/salaryexit-v2/04-financial-source-register.md` — status refreshed below.

`lib/config/financial-year.ts` **numeric slabs unchanged** in this audit; worked-examples snapshot not rotated.

---

## Hotfix path (production `origin/main`)

Cherry-pick calculator fix **6d97026** and content fix **7fb5c3b** (plus this commit’s guide/doc/tests) into `hotfix/financial-corrections`, then separate **Next.js 16.5.3** security upgrade commit. Roll back by reverting those commits on main without touching v2-only paths.

---

## Remaining risks (track, do not silent-fix)

1. Gratuity fixed-term one-year eligibility and the 10-month average for non-covered exemption.  
2. West Bengal professional tax for April–September 2026 (previous schedule not auto-computed).  
3. Professional tax for states not in the verified list.  
4. Government pay matrix still unverified.  
5. IndexNow www.www hostname bug (known, out of audit scope).  
6. Freshness date mismatch across JSON-LD, sitemap, guides (pre-existing).