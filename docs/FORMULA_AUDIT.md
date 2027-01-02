# SalaryExit India — formula & assumptions audit

Reference for QA and finance review. Implementation lives in `lib/calculators/` and `lib/config/`. FY defaults: `FY2026_27` in `lib/config/financial-year.ts` (Budget 2026 made no slab changes; slabs identical to FY2025_26).

## Summary: assumption-heavy vs lighter tools

| Heavier assumptions | Lighter / mechanical |
|---------------------|----------------------|
| CTC → in-hand, Salary breakdown, Tax regime (slabs, §156/87A, surcharge) | Salary hike %, Offer comparison (ranking only) |
| HRA (rent proofs, regime), Gratuity (tax law), Leave encashment (policy) | Final settlement (user sum) |
| EPF (EPS split), Notice buyout (contract vs calendar) | — |

---

## Audit table

| Calculator | Core formula(s) | Exact in code | Estimated / simplified | Key assumptions | Inputs that drive accuracy | Disclose to users |
|------------|-----------------|---------------|------------------------|-----------------|---------------------------|-------------------|
| **Income tax core** (`income-tax.ts`, `surcharge.ts`, `lib/financial/tax/liability.ts`) | Progressive slabs; cess = 4% of tax+surcharge after rebate; §156/87A; new-regime marginal relief; surcharge 10/15/25/37% with marginal relief (new capped at 25%) | Slab + surcharge arithmetic for given taxable income | Old-regime §87A simplified; optional resident age band for old-regime senior (nil ₹3L) and super-senior (nil ₹5L) slabs; new-regime slabs unchanged by age; no special surcharge cap on dividend LTCG | FY slabs from config; default age band under 60 | Taxable income (after std ded, deductions); optional age band | Not a substitute for filing; verify FY |
| **Annual tax** (`annual-tax.ts`) | Wraps slabs + 87A for one regime | Same as above | New regime: std ded only; old: 80C cap bucket + optional HRA | `section80CCap` ₹1.5L; PF+other 80C combined | Gross, PF, other VI-A, HRA exempt, regime | Old vs new deduction treatment |
| **CTC → in-hand** (`ctc-to-inhand.ts`) | `inHandMonthly = gross/12 − PF/12 − PT/12 − totalTax/12` | Arithmetic once tax and PF known | Tax from liability stack including surcharge; TDS spread flat | PF from explicit annual or from Basic+DA via `computeEmployeePfAnnual`; old regime: PT deductible (§19 Table Sl.1), only PF in 80C on this screen | Gross, regime, PT, PF or Basic+DA | Bonus/perq timing not modeled; old regime 80C limitation on this screen |
| **Salary breakdown** (`salary-breakdown.ts`) | Same tax path + line items | Consistent with annual-tax | Same limits as above | Full old-regime: other 80C + HRA fields | All salary inputs | Same as CTC + richer disclosure in UI |
| **Tax regime comparison** (`tax-regime-comparison.ts`) | Taxable old = gross − std − min(PF+other,1.5L) − HRA − PT; taxable new = gross − std | Side-by-side totals incl. surcharge | Simplified §87A | Same FY | Gross, PF, other 80C, HRA exempt, PT | High incomes need surcharge disclosure in UI |
| **PF employee** (`pf.ts`) | `min(wage, ceiling) × 12%` (defaults) | Rate × wage math | Ceiling on/off | Current ₹25k ceiling from 17 Sep 2026; FY transition uses five old months, September 16/30 old + 14/30 new, six new months | Monthly PF wage | Employer EPS split not shown |
| **EPF** (`epf.ts`) | Employee + employer monthly on PF wage | Same | Employer rate is total-EPF-style approximation | Same ceiling model | PF wage, optional ceiling override | EPS/EDLI not split |
| **HRA** (`hra.ts`) | Exemption = min(actual HRA, rent−10%(B+DA), 50%/40% of B+DA) | Three-way min | Annual only; old-regime context | TY 2026-27 uses eight 50% cities (Rule 279); earlier-year option uses the four-city rule 2A list | Basic, DA, HRA, rent, city, tax year | Proofs, partial year, regime choice |
| **Gratuity** (`gratuity.ts`) | `(15/26) × monthly × years` | Formula | Covered: completed years, part-year >6 months rounds up, exempt cap ₹20L. Non-covered: half-month × completed years, same cap. Government: fully exempt | 5-year warning; last-drawn wage stands in for 10-month average | Last salary, years, covered flag, government flag | Tax on gratuity is not final; fixed-term one-year eligibility is disclosed, not a separate formula |
| **Leave encashment** (`leave-encashment.ts`) | `(B+DA monthly / 26 or 30) × days` | Daily rate × days | 10(10AA) not modeled | 26 vs 30 employer policy | Monthly base, days, basis | Gross before tax only |
| **Notice buyout** (`notice-buyout.ts`) | `(gross / daysInMonth) × noticeDays` | Calendar days | Working-day contracts differ | Month/year for denominator | Gross, notice days, month | Pre-tax gross |
| **Final settlement** (`final-settlement.ts`) | Sum(lines) − sum(deductions) | Arithmetic | No inference of components | User-entered lines | All line items | Nothing implied beyond entries |
| **Salary hike** (`salary-hike.ts`) | Δ = new−old; % = Δ/old | Exact | CTC definition must match | User-defined “CTC” | Old and new annual figures | Variable/bonus consistency |
| **Offer comparison** (`offer-comparison.ts`) | Sort by in-hand and by CTC | Ranking only | No tax math | User-supplied comparability | CTC, in-hand, optional tax columns | Variable pay / RSU not modeled (warning) |

---

## Maintenance

- Update `lib/config/financial-year.ts` after Budget changes.
- Keep `*_WORKED_EXAMPLE_INPUT` constants in calculator modules aligned with UI worked examples and `tests/scenario-vectors.test.ts`.


PF revision reviewed 2026-10-14: `computeEmployeePfAnnual` is the current monthly
run rate ×12. `computeEmployeePfFy2026Annual` separately totals Tax Year / FY 2026–27 for
constant wages and existing membership (or explicitly newly covered from 17 September).
At PF wage ≥₹25,000: current ₹3,000/month; annualized ₹36,000; September ₹2,360;
full-FY ₹29,360. Full-Basic contributions have no wage cap. Explicit annual PF overrides
remain authoritative for actual employee deductions; no automatic membership inference.
`computeCtcToInHand` uses current monthly cash for take-home and the Tax Year PF total for
old-regime deduction modelling when Basic+DA is supplied.
Sources: PIB releases [2311968](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2311968)
and [2314111](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2314111);
[EPFO employer portal](https://unifiedportal-emp.epfindia.gov.in/epfo/), wage-ceiling FAQ Q7–9.
See `docs/growth/pf-ceiling-release-2026-10-14.md` for archive and rounding context.
