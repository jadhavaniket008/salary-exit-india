# SalaryExit India — formula notes

See also **[docs/FORMULA_AUDIT.md](../../docs/FORMULA_AUDIT.md)** for a QA/finance-oriented table (exact vs estimated, disclosures).

This document explains what each calculator **estimates**, the **assumptions** baked into code, and where results are **not** exact tax or legal outcomes. Always treat outputs as **indicative**; payroll, state laws, and employer policies vary.

## CTC → in-hand (`ctc-to-inhand.ts`)

- **Estimates** monthly take-home after employee PF, professional tax (user-supplied annual), and spreading annual TDS evenly across 12 months.
- **Simplified**: Uses gross salary as the income-tax base; does not model perquisites or arrears timing. **Surcharge** on slab tax (10% from ₹50L taxable, stepping up to 37% in old regime / capped at 25% in new regime) and **surcharge marginal relief** are included via `surcharge.ts` and `lib/financial/tax/liability.ts`.
- **Warning**: Show users that actual Form 16 TDS can differ.

## Salary breakdown (`salary-breakdown.ts`)

- **Estimates** annual taxable income, tax after Section 156 rebate / earlier 87A (simplified), cess, and net after PF and PT.
- **Optional** `hraExemptionAnnual` for old regime only (pre-computed).
- **Simplified**: New regime ignores 80C/HRA; old regime lumps eligible PF + other 80C into the ₹1.5L cap.

## Employee PF (`pf.ts`)

- **Formula**: Monthly employee PF ≈ `employeeContributionRate × PF wage`, with optional `min(PF wage, ₹25,000) from 17 September 2026` when statutory ceiling is enabled.
- **Simplified**: Does not model EPS diversion, EDLI, or voluntary PF above statutory norms.

## HRA exemption (`hra.ts`)

- **Formula (Schedule III Sl. 11 / earlier Section 10(13A))**: Exemption = minimum of:
  1. Actual HRA received  
  2. Rent paid − 10% of (Basic + DA)  
  3. 50% of (Basic + DA) in a **specified city** (Mumbai, Delhi, Kolkata, Chennai, Hyderabad, Pune, Ahmedabad, Bengaluru from TY 2026-27), else 40%  
- **Requires**: Old regime selection; rent receipts and city classification are user responsibilities. Tax Year 2026–27 uses Rule 279 eight 50% cities. An earlier-year option uses the previous four-city rule 2A list, so Hyderabad, Pune, Ahmedabad and Bengaluru then use 40%.
- **Simplified**: Uses annual inputs; ignores partial-year rent changes.

## Gratuity (`gratuity.ts`)

- **Formula (Payment of Gratuity Act style)**: `(15 / 26) × last drawn monthly salary × years of service`. Covered employers count completed years, with a part-year over six months rounded up.
- **Tax**: Covered exemption is capped at ₹20 lakh. Non-covered exemption is half a month × completed years, same cap. Central or State Government gratuity is treated as fully exempt. Last-drawn wages stand in for the 10-month average used in some exemption limbs.
- **Warning**: Eligibility typically needs **5+ years** (exceptions exist, including death, disablement and qualifying fixed-term service). Fixed-term one-year eligibility is disclosed, not a separate formula. Always flag for users.

## Leave encashment (`leave-encashment.ts`)

- **Formula (estimate):** `dailyRate = (Basic + DA) monthly / dayBasis` where `dayBasis` is **26** or **30**; `encashment = dailyRate × unusedLeaveDays`.
- **Simplified**: Many employers use Basic (+DA) and a 26-day or 30-day divisor; others use different bases or caps.
- **Tax**: Exemption under Section 10(10AA) for eligible cases is **not** modeled.

## Notice buyout (`notice-buyout.ts`)

- **Formula**: `(gross monthly / days in month) × notice days`.
- **Simplified**: Calendar month length; contracts may use fixed 30-day months or working days.

## Final settlement (`final-settlement.ts`)

- **Estimates** only what the user enters: sum of credit lines minus deductions.
- **Does not infer** leave encashment, statutory dues, or recoveries.

## Salary hike (`salary-hike.ts`)

- **Formula**: Absolute increase = `new − old`; percent = `(increase / old) × 100` when `old > 0`.

## Offer comparison (`offer-comparison.ts`)

- **Ranks** offers by pre-computed in-hand and CTC — **no new math**; consistency depends on using the same methodology for each offer.

## Income tax & regime comparison (`income-tax.ts`, `annual-tax.ts`, `tax-regime-comparison.ts`)

- **Slabs & cess**: Progressive slab tax plus **4% health and education cess** on tax after rebate (not on income).
- **Section 156 rebate** (Income Tax Act, 2025; earlier Section 87A framework): **Simplified**:
  - Old regime: rebate up to ₹12,500 when taxable income ≤ ₹5,00,000 (verify tax-year-specific rules).
  - New regime: full rebate of tax when taxable income ≤ the FY's configured limit (₹12,00,000 for FY 2025-26 / Tax Year 2026–27; verify tax-year-specific rules and conditions).
  - New regime **marginal relief**: just above the limit, tax before cess is capped at (taxable income − limit), i.e. `rebate = max(0, slabTax − excess)`. Relief phases out once slab tax exceeds the excess (~₹12.71L taxable for Tax Year 2026–27).
- **Modeled**: Surcharge bands and surcharge marginal relief for income above ₹50 lakh taxable (new regime surcharge capped at 25%).
- **Not modeled**: Rebate beyond Section 156 / earlier 87A, perquisites, capital gains, loss set-off, alternate minimum tax, etc. Resident old-regime senior and super-senior slabs are optional via the age band; the default remains under 60. New-regime slabs do not change with age.

## EPF (`epf.ts`)

- **Estimates** employee + employer contributions as rates × PF wage (with optional ceiling).
- **Simplified**: Employer EPS/EDLI/admin splits are **not** separated.

---

## Where laws differ

- **Professional tax**: State-wise slabs; placeholders only until configured.
- **PF wage**: Employer-specific definitions of Basic+DA and caps.
- **HRA / rent**: Metro list and proof requirements.
- **Gratuity**: Covered vs non-covered employers; tax on excess beyond exempt limits.
- **Notice buyout**: Policy and contract wording.

---

## Maintenance

Update `lib/config/financial-year.ts` after each Union Budget when slabs, standard deductions, or rebate thresholds change. Cross-check with the **Income Tax Act, 2025** (Tax Year terminology from 1 April 2026) and **Finance Act** for the relevant tax year.


PF revision reviewed 2026-10-14: `computeEmployeePfAnnual` is the current monthly
run rate ×12. `computeEmployeePfFy2026Annual` separately totals Tax Year / FY 2026–27 for
constant wages and existing membership (or explicitly newly covered from 17 September).
At PF wage ≥₹25,000: current ₹3,000/month; annualized ₹36,000; September ₹2,360;
full-FY ₹29,360. Full-Basic contributions have no wage cap. Explicit annual PF overrides
remain authoritative for actual employee deductions; no automatic membership inference.
`computeCtcToInHand` uses current monthly cash for take-home, and the Tax Year PF total for
old-regime deduction modelling when Basic+DA is supplied (not the annualized October run-rate).
Sources: PIB releases [2311968](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2311968)
and [2314111](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2314111);
[EPFO employer portal](https://unifiedportal-emp.epfindia.gov.in/epfo/), wage-ceiling FAQ Q7–9.
See `docs/growth/pf-ceiling-release-2026-10-14.md` for archive and rounding context.
