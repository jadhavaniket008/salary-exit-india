# 04 — Financial Source Register

As of **1 January 2027** (audit completed — see `17-financial-audit.md`). Tax year in progress: **Tax Year (TY) 2026-27** (1 April 2026 to 31 March 2027).
These are research notes for an estimate-only product. They are not tax or legal advice.

---

## Key findings and engine implications

### Checked assumptions

| Assumption in codebase | Result |
|---|---|
| New slabs 0-4L nil, then 5/10/15/20/25/30% in ₹4L steps | **Matches** (s.202(1)) |
| Std deduction ₹75,000 new / ₹50,000 old | **Matches** (s.19(1)) |
| New-regime rebate to ₹12L with marginal relief | **Matches** (s.156(2)). Cap is ₹60,000. Residents only |
| Old slabs 2.5/5/10L at 5/20/30% | **Matches for under-60s only**. Senior slabs differ |
| Old rebate ₹12,500 up to ₹5L | **Matches** |
| Cess 4% | **Matches** |
| PF ceiling ₹25,000 from 17 Sep 2026 | **Matches**. The September split (16/30, 14/30) in `lib/calculators/pf.ts` matches the EPFO FAQ illustration |
| HRA 50% cities = 4 in old copy | **Fixed 2027-01-01** — eight specified cities in UI/guides (Rule 279) |
| Surcharge in user calculators | **Fixed 2027-01-01** — `surcharge.ts` + liability stack |
| Old-regime PT deduction | **Fixed 2027-01-01** — s.19 Table Sl. 1 |
| Reverse salary monotonicity | **Fixed 2027-01-01** — `smallestAmountMeeting` |

### Hardening status (1 January 2027, evening)

1. **Gratuity.** Covered employers use completed years, with a part-year over six months rounded up. Non-covered exemption is half a month × completed years, capped at ₹20 lakh. Government gratuity is treated as fully exempt. Remaining disclosed limits: last-drawn salary stands in for the 10-month average; fixed-term one-year eligibility is warned, not a separate formula.
2. **Professional tax.** State schedules are modelled for Maharashtra, Karnataka, West Bengal from 1 October 2026, Telangana, Greater Chennai, and Haryana. Unlisted states and West Bengal before 1 October 2026 return unmodelled and are not treated as ₹0. Default annual field remains the Maharashtra top slab of ₹2,500.
3. **Senior-citizen slabs.** Old-regime resident 60–79 nil to ₹3 lakh; 80+ nil to ₹5 lakh. New-regime slabs do not change with age. Non-residents keep under-60 old slabs. Dividend/LTCG surcharge is out of salary-calculator scope.
4. **HRA.** Tax Year 2026-27 uses eight 50% cities. An earlier-year option keeps Hyderabad, Pune, Ahmedabad and Bengaluru at 40%.
5. **Section numbers in comments.** `lib/config/financial-year.ts` comments still mix legacy FY/section labels; prose migration ongoing in guides.

### Upcoming dates

- **1 January 2027 (in force from this date):** the E-Commerce (Amendment) Rules, 2026 take effect. Check whether selling paid reports makes SalaryExit an "e-commerce entity" (legal view needed).
- **13 May 2027:** main DPDP duties take effect.
- **About May 2027:** 8th Pay Commission report due.

### Could NOT be verified

| Item | State |
|---|---|
| Union Budget 2027 date | No official announcement found. 1 Feb 2027 is convention only |
| CGHS monthly rates | Only third-party copies of the 2017 OM; official host unreachable |
| Pay Level 13 entry ₹1,23,100 | Only a third-party copy of G.S.R. 592(E) read |
| "3%" annual increment wording | Rules define increment as the next matrix cell; no 3% text found in them |
| 7 July 2017 Transport Allowance OM (main rate table) | Read only on a third-party host |
| Karnataka PT ₹25,000 threshold | 2025 Act (official) states amounts only; threshold is secondary |
| Delhi and UP levy no PT | Secondary (proof of absence). Haryana has an official memo |
| State-by-state Labour Code rules | Official answers give no full list; list is secondary |
| EPFO circular on applying the 50% wage rule to PF | None found |
| Gazette copies of the EPF 12% / EPS 8.33% / EDLI 0.5% notifications | Secondary hosts. Rates confirmed by the official EPFO FAQ |
| S.O. 1420(E) (₹20L statutory gratuity, 2018) | Gazette not read. Amount confirmed by MoLE FAQ |
| Meaning of "pro rata" for fixed-term gratuity | Law and FAQ do not define rounding |
| MoLE FAQs on the 50% base | **Conflict** (see LAB-WAGE-FAQ-2627) |
| Cost basis for later sale of ESOP/RSU shares | Not researched |
| Schedule XV (items eligible under s.123) | Not read |

---

## How to read this register

- **VERIFIED-OFFICIAL**: an official page or PDF stating the value was retrieved and read. Some were read through the search tool's retrieval of the official URL rather than a separate download.
- **SECONDARY-ONLY**: only a third-party source or third-party copy was read.
- **UNVERIFIED**: could not be confirmed.
- **Status**: enacted / proposed / illustrative (derived by us) / superseded.
- **Verified** date for every record is **2026-12-31**.
- "n/c" = date not captured.

### Source keys

| Key | URL | Published |
|---|---|---|
| ACT (Income-tax Act 2025 as amended) | https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf | assent 21 Aug 2025 |
| FA26 (Finance Act 2026, No. 4 of 2026) | https://egazette.gov.in/WriteReadData/2026/271439.pdf | 30 Mar 2026 |
| SCH1 (First Schedule page) | https://wm.incometaxindia.gov.in/w/first-schedule-104 | n/c |
| RATES (Department tax-rates page) | https://wm.incometaxindia.gov.in/w/%E2%80%8Btax-rates-2 | n/c |
| RULES26 (Notif. 22/2026, G.S.R. 198(E)) | https://www.incometaxindia.gov.in/documents/d/guest/en-notified-it-rules-2026-20-03-2026-pdf | 20 Mar 2026 |
| EPFOFAQ | https://pmvbry-cdn.epfindia.gov.in/wp-content/uploads/2026/09/EPFO_Wage_Ceiling_FAQs.pdf | Sep 2026 |
| FAQ-DEC (MoLE, 30.12.2025) | https://www.labour.gov.in/static/uploads/2026/01/de4758d5bfeffc456d7de97a801891b0.pdf | 30 Dec 2025 |
| FAQ-MAR (MoLE, 16.03.2026) | https://www.labour.gov.in/static/uploads/2026/03/a4ccf4c6d97c4f1f36a6d83f8c64213d.pdf | 16 Mar 2026 |

---

## 1. Income tax, TY 2026-27

### TAX-SLAB-NEW-2627 — Default (new) regime slabs
- Values: ≤4,00,000 nil; 4-8L 5%; 8-12L 10%; 12-16L 15%; 16-20L 20%; 20-24L 25%; above 24L 30%.
- Law: ITA 2025 s.202(1). Source: ACT, RATES.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-SLAB-OLD-2627 — Old regime (opt-out), under 60
- Values: ≤2,50,000 nil; 2.5-5L 5%; 5-10L 20%; above 10L 30%.
- Law: FA26 First Schedule Part I-B Para A; opt-out under s.202(4). Source: FA26, SCH1, RATES.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-SLAB-OLD-SENIOR-2627 — Old regime, resident seniors
- Values: age 60-79: nil to 3,00,000, then 5% to 5L, 20% to 10L, 30% above. Age 80+: nil to 5,00,000, 20% to 10L, 30% above.
- Law: FA26 First Schedule Part I-B Para A. Source: RATES.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-STD-DED-2627 — Salary standard deduction
- Values: ₹75,000 under s.202(1); ₹50,000 otherwise; never more than salary.
- Law: s.19(1) Table Sl. 2. Source: ACT.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-PT-DED-2627 — Deduction for professional tax paid
- Values: deductible in full in the old regime; not allowed under s.202.
- Law: s.19(1) Table Sl. 1; s.202(2)(a)(iv). Source: ACT.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-REBATE-OLD-2627
- Values: resident individual, total income ≤5,00,000: rebate = min(tax, 12,500).
- Law: s.156(1). Source: ACT, RATES.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-REBATE-NEW-2627 — Rebate and marginal relief
- Values: resident individual under s.202(1). Income ≤12,00,000: rebate = min(tax, 60,000). Above 12L, where tax > (income − 12L): rebate = tax − (income − 12L). Rebate cannot exceed tax at s.202(1) rates, so it does not offset special-rate capital-gains tax.
- Law: s.156(2), (3). Source: ACT, RATES.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-SURCHARGE-OLD-2627
- Values: above 50L to 1Cr 10%; above 1Cr to 2Cr 15%; above 2Cr to 5Cr 25%; above 5Cr 37%. The 2Cr and 5Cr tests exclude dividend and ss.196/197/198 gains. If total including them exceeds 2Cr but the higher bands do not apply, 15%. Surcharge on the tax on those items is capped at 15%.
- Law: FA26 First Schedule (Part I-B / III surcharge table). Source: SCH1, RATES, FA26.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-SURCHARGE-NEW-2627
- Values: above 50L 10%; above 1Cr 15%; above 2Cr 25% (no 37% band). Same 15% cap on dividend and capital-gains tax.
- Law: FA26 s.3, surcharge table Sl. No. 10 (income under s.202). Source: FA26, RATES.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-SURCHARGE-MR-2627 — Surcharge marginal relief
- Values: tax + surcharge ≤ (tax + surcharge at the threshold) + (income − threshold), at each of 50L, 1Cr, 2Cr, 5Cr. New regime has no separate 5Cr step in rates.
- Law: FA26 surcharge marginal-relief tables. Source: SCH1, FA26, RATES.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-CESS-2627
- Values: 4% Health and Education Cess on tax plus surcharge. No marginal relief on cess.
- Law: FA26 s.3. Source: FA26, RATES.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-DED-123-2627 — Old-regime "80C"
- Values: cap ₹1,50,000 for Schedule XV items.
- Law: s.123. Source: ACT. (Schedule XV item list not read.)
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-DED-124-2627 — NPS (includes old 80CCD(2))
- Values: employer contribution deduction up to 14% of salary (Central/State Government) or 10% (others), and 14% for all employers under s.202(1). Own additional contribution ₹50,000 (old regime). Salary = basic + DA if employment terms provide.
- Law: s.124, incl. s.124(3); s.202(2) allows 124(1), 124(2). Source: ACT.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-DED-126-2627 — Health insurance (old "80D")
- Values: ₹25,000 self/family; ₹25,000 parents; ₹50,000 where senior citizen; preventive check-up ₹5,000 within those limits; senior medical expenditure up to ₹50,000 if uninsured. Old regime only.
- Law: s.126. Source: ACT.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-HP-INTEREST-2627 — Self-occupied home-loan interest
- Values: ₹2,00,000 cap (acquired/constructed within 5 years, with lender certificate), otherwise ₹30,000. Not allowed for self-occupied property under s.202; new-regime house-property loss cannot be set off against other heads. In the old regime, house-property loss set off against other heads is capped at ₹2,00,000.
- Law: s.22(1)(b), (2); s.109; s.202(2)(a)(v), (b). Source: ACT.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-CHVIII-NEW-2627 — Deductions allowed in new regime
- Values: from Chapter VIII only s.124(1), 124(2), 125(2) and 146.
- Law: s.202(2). Source: ACT.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-PERQ-RETIRAL-2627
- Values: employer PF + NPS + superannuation above ₹7,50,000 a year is a taxable perquisite.
- Law: s.17(1)(h); accretion under Rule 16. Source: ACT, RULES26.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-HRA-2627 — HRA exemption
- Values: least of (a) HRA received; (b) rent − 10% of salary; (c) 50% of salary if the accommodation is in Mumbai, Kolkata, Delhi, Chennai, Hyderabad, Pune, Ahmedabad or Bengaluru, else 40%. Salary = basic + DA if terms provide. Old regime only.
- Law: Schedule III Table Sl. 11 (s.11); Rule 279. Source: RULES26; https://wm.incometaxindia.gov.in/w/schedule-iii-7
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-HRA-METRO4 — Four-city list (old rule)
- Values: Mumbai, Delhi, Kolkata, Chennai only.
- Law: Income-tax Rules 1962, r.2A. Source (secondary): https://www.taxmann.com/post/blog/income-tax-rules-2026-salary-hra-perquisites
- superseded from 1 Apr 2026 | SECONDARY-ONLY | applies up to AY 2026-27

### TAX-LTA-2627 — Leave travel concession
- Values: actual travel cost only. Air: entitled-class fare by shortest route. Rail-connected (non-air): up to AC first class. Not rail-connected: 1st/deluxe public transport, or ₹30/km where none exists. 2 journeys per 4-calendar-year block from 2022; one unused journey carries to the first year of the next block. Max 2 surviving children (exceptions: born before 1 Oct 1998, multiple births after one child). Old regime.
- Law: Schedule III Sl. 8; Rule 278. Source: RULES26.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-LTA-BLOCK-CURRENT
- Values: current block = calendar 2026-2029 (our arithmetic from Rule 278(2)).
- illustrative | derived | TY 2026-27

### TAX-GRATUITY-EXEMPT-2627
- Values: government: fully exempt. Covered by gratuity law: as computed under PGA 1972 s.4(2), (3). Others: min(actual, notified limit, half-month average salary (10 months) × completed years). Limit is aggregated across employers over lifetime. Allowed in both regimes as a s.19 deduction.
- Law: s.19(1) Table Sl. 3-6; s.19(2)(a). Source: ACT.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-GRATUITY-LIMIT-20L
- Values: ₹20,00,000 for retirement/death/termination on or after 29 Mar 2018.
- Law: Notif. 16/2019, S.O. 1213(E) (old s.10(10)(iii)), continued by ITA 2025 s.536(2)(j).
- Source: https://www.incometaxindia.gov.in/documents/d/guest/notification_16_2019-pdf ; continuation: https://wmstatic-prd.incometaxindia.gov.in/documents/81799/11848482/Updated-FQAs-on-Interplay%26Transitions.pdf/e10ad2b6-9495-de90-58d3-20606d8954ae?t=1775128640970
- published 8 Mar 2019 | enacted | VERIFIED-OFFICIAL | TY 2026-27

### TAX-LEAVE-ENCASH-EXEMPT-2627
- Values: government: fully exempt. Non-government: min(cash equivalent of leave at ≤30 days per year of service, 10 × average monthly salary, notified limit, actual). Lifetime aggregate limit.
- Law: s.19(1) Table Sl. 13-14; s.19(2)(f). Source: ACT.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### TAX-LEAVE-ENCASH-LIMIT-25L
- Values: ₹25,00,000, effective 1 Apr 2023.
- Law: Notif. 31/2023, S.O. 2276(E); continued by s.536(2)(j).
- Source: https://www.incometaxindia.gov.in/documents/d/guest/notification-31-2023-pdf ; https://www.pib.gov.in/PressReleasePage.aspx?PRID=1927265
- published 24 May 2023 | enacted | VERIFIED-OFFICIAL | TY 2026-27

### TAX-VRS-RETRENCH-2627
- Values: voluntary retirement up to ₹5,00,000; retrenchment compensation min(actual, IDA s.25F(b) amount, notified limit of at least ₹50,000).
- Law: s.19(1) Table Sl. 12 and 10. Source: ACT.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

---

## 2. Income-tax Rules 2026: forms

| Old | New | Rule / section |
|---|---|---|
| 12B and 12BAA | **Form 122** | r.204; s.392(4)(a) |
| 12BB | **Form 124** | r.205; s.392(5)(b) |
| 16 | **Form 130** | r.215 |
| 24Q | **Form 138** | r.219; s.397(3)(b) |
| 26AS / AIS | **Form 168** | r.245; s.510 |

### FORM-122-2627 — Employee's declaration to employer
- Values: employee *may* furnish (a) salary from other employer(s) in the same tax year, with allowances, perquisites, PF accretion and TDS; (b) house-property loss; (c) other income (not a loss); (d) TDS/TCS. Department note says as early as possible, not later than 31 March. Perquisite statement: Form 130 columns if salary ≤₹1,50,000, else Form 123.
- Law: r.204(1), (2). Source: RULES26; https://www.incometaxindia.gov.in/documents/d/guest/fn-122
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### FORM-124-2627 — Statement of claims
- Values: HRA (landlord name, address, PAN where rent >₹1,00,000, relationship); LTC (evidence of expenditure); home-loan interest (lender name, address, PAN); Chapter VIII deductions (evidence).
- Law: r.205. Source: RULES26; https://www.incometaxindia.gov.in/documents/d/guest/fn-124
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### FORM-130-2627 — Salary TDS certificate
- Values: due by 15 June after the tax year. With several employers, each issues Parts A and B; Part C by each or by the last, at the assessee's option.
- Law: r.215. Source: RULES26.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### FORM-138-2627 — Quarterly salary TDS statement
- Values: due 31 Jul, 31 Oct, 31 Jan, 31 May. Annexure II (salary detail) in Q4.
- Law: r.219. Source: https://www.incometaxindia.gov.in/documents/d/guest/fn-138 ; RULES26.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### FORM-168-2627 — Annual Information Statement
- Values: replaces 26AS/AIS from TY 2026-27; 26AS still applies up to AY 2026-27. Rule requires upload within 90 days from the end of the month the information is received.
- Law: s.510; r.245. Source: https://www.incometaxindia.gov.in/documents/d/guest/form-168-faqs ; https://www.incometaxindia.gov.in/documents/d/guest/fn-168 ; RULES26.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

### RULES-AMEND-2026
- Values: Fifth Amendment (Notif. 121/2026, G.S.R. 830(E), 22 Sep, effective 1 Oct 2026) changes rules 215/218/219 and Forms 132/141 for property TDS; no salary Form 130 change in the text read. Fourth Amendment (Notif. 120/2026, G.S.R. 822(E), 17 Sep 2026) touches rules 160/176/225/246/256.
- Source: https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-09/Notification-no-121-2026.pdf ; https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-09/Notification-no-120-2026.pdf
- enacted | VERIFIED-OFFICIAL (extracts) | TY 2026-27
- G.S.R. 656(E), 24 Jul 2026 (earlier amendment): content not reviewed, UNVERIFIED.

---

## 3. TDS on salary

### TDS-392-2627
- Values: (1) TDS at the **average rate** of income-tax on rates in force, on estimated salary for the tax year. (2) Employer may bear tax on non-monetary perquisites. (4)(a) Employer **shall take into account** particulars the employee chooses to give: other-employer salary, s.157 relief, house-property loss, other income, TDS/TCS. (4)(b) These cannot reduce salary TDS except for house-property loss and TDS/TCS credit. (5) Employer gives perquisite statement, obtains claim evidence, and may adjust excess or shortfall in later deductions.
- Law: ITA 2025 s.392 (earlier s.192). Source: ACT.
- enacted | VERIFIED-OFFICIAL | effective 1 Apr 2026 | TY 2026-27

---

## 4. Labour Codes

### LAB-COMMENCE
- Values: all four Codes in force **21 November 2025**.
- Law: S.O. 5322(E) (Code on Wages) and companion notifications. Source: https://egazette.gov.in/WriteReadData/2025/267885.pdf ; https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&NoteId=156140&id=156140&lang=2&reg=3
- published 21 Nov 2025 | enacted | VERIFIED-OFFICIAL

### LAB-WAGE-2Y — "Wages" definition
- Values: includes basic, DA, retaining allowance. Excludes (a) statutory bonus not part of employment terms, (b) value of house accommodation/amenities, (c) employer PF/pension contribution and interest, (d) conveyance/travel concession, (e) sum to defray special expenses, (f) HRA, (g) award/settlement sums, (h) overtime, (i) commission, (j) gratuity, (k) retrenchment compensation, retirement benefit, ex gratia.
  **50% rule:** if (a) to (i) exceed 50% of all remuneration (or a notified %), the excess is added back to wages. (j) and (k) are outside this add-back. For equal-pay and payment-of-wages purposes, (d), (f), (g), (h) count as wages. Remuneration in kind counts up to 15% of total wages.
- Law: Code on Wages 2019 s.2(y); same definition in Code on Social Security 2020 s.2(88). Source: https://www.labour.gov.in/static/uploads/2025/06/c328da14bbb15fc4ad571dc33e7a4ab3.pdf
- enacted | VERIFIED-OFFICIAL | effective 21 Nov 2025

### LAB-WAGE-FAQ-2627 — Ministry guidance (not binding)
- Values: performance incentives, ESOPs, variable pay and reimbursements are not wages; leave encashment is not an allowance (FAQ-DEC). Overtime counts in the 50% test; only employer PF/pension and statutory bonus among statutory items are included; gratuity, ESI and retirement benefits are not (FAQ-MAR).
- **Conflict:** FAQ-DEC's example uses total remuneration ₹76,000 *including* ₹16,000 gratuity/retrenchment (basic+DA ₹20,000; allowances ₹40,000; add back ₹2,000 → ₹22,000). FAQ-MAR says gratuity is not included. Do not silently choose one; show the assumption.
- Source: FAQ-DEC, FAQ-MAR.
- illustrative guidance | VERIFIED-OFFICIAL (as to what the FAQs say)

### LAB-RULES-CENTRAL
- Values: Central Rules under all four Codes notified **8 May 2026** (cited as G.S.R. 342-345(E); numbers secondary). Apply to central-sphere establishments.
- Source: https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU1242_PMJXys.pdf (answer of 27 Jul 2026)
- enacted | VERIFIED-OFFICIAL (date)

### LAB-RULES-STATE
- Values: official statements say most States have published or pre-published rules. A secondary tracker (22 Dec 2026) lists final rules under all four Codes in AP, Arunachal, Bihar, Chandigarh, Chhattisgarh, Gujarat, Ladakh, Lakshadweep, UP; partial in Punjab, Goa, Maharashtra, Rajasthan, Delhi, J&K, Mizoram, Uttarakhand, Sikkim; drafts elsewhere. Other trackers give different counts.
- Source: https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU2438_tUlmjB.pdf ; (secondary) https://nidhisetu.co.in/resources/trackers/labour-code-state-rules
- mixed | general position VERIFIED-OFFICIAL (extract); **state list SECONDARY-ONLY**

### LAB-GRAT-ELIGIBILITY
- Values: 5 years' continuous service; not required on death, disablement, expiry of fixed-term employment or notified events. 15 days' last-drawn wages per completed year or part over 6 months. Fixed-term and deceased employees: **pro rata**.
- Law: Code on Social Security 2020 s.53(1), (2). Source: https://www.indiacode.nic.in/indiacode/bitstream/123456789/16823/1/aA2020-36.pdf
- enacted | VERIFIED-OFFICIAL | effective 21 Nov 2025

### LAB-GRAT-FTE-1Y
- Values: fixed-term employee eligible after **one year** of service from contract start; 11 months does not qualify. Applies to direct employees, not contract labour. New wage basis applies to gratuity payable on or after 21 Nov 2025.
- Source: FAQ-MAR Q14, Q17, Q19. (The one-year threshold is FAQ guidance; a secondary source cites Central Rule 33(1)(a), not read.)
- illustrative guidance | VERIFIED-OFFICIAL (FAQ)

### LAB-GRAT-CAP
- Values: statutory maximum currently ₹20 lakh (s.53(3) names no figure; contracts may give more).
- Source: FAQ-DEC; (secondary for S.O. 1420(E), 29 Mar 2018) https://sjainlaw.in/our-insights/gratuity-under-code-on-social-security/
- enacted | VERIFIED-OFFICIAL (amount)

### LAB-PF-WAGE-PRACTICE
- Values: EPF wage ceiling test uses "wages" under CoSS s.2(88), not gross salary. FAQ examples describe EPF wages as basic + DA + retaining allowance. **No EPFO circular found** prescribing how to run the 50% add-back in PF computation.
- Source: EPFOFAQ Q25-Q27.
- guidance | VERIFIED-OFFICIAL (FAQ); absence of circular UNVERIFIED

---

## 5. EPF / EPS / EDLI

### PF-CEILING-25000
- Values: ₹25,000 a month from **17 September 2026**.
- Law: S.O. 5109(E), CoSS s.2(89), superseding S.O. 2702(E) of 29 May 2026.
- Source: https://pmvbry-cdn.epfindia.gov.in/wp-content/uploads/2026/09/Wage-Ceiling-Circular-28.09.2026.pdf ; https://www.pib.gov.in/PressReleasePage.aspx?PRID=2310973&lang=2&reg=48
- published 17 Sep 2026 | enacted | VERIFIED-OFFICIAL

### PF-CEILING-15000
- Values: ₹15,000 (September 2014 to 16 September 2026).
- Source: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2314111
- superseded | VERIFIED-OFFICIAL

### PF-RATES-2627
- Values: employee 12%; employer 12%, of which EPS 8.33% and EPF 3.67% for EPS members. Non-EPS members (e.g. joined above the ceiling): full 12% to EPF. EDLI 0.50% (employer). Admin charges 0.50%, minimum ₹500 a month per contributing establishment (₹75 if no contributing member). Some establishment classes have different rates (notification S.O. 3582(E), 1 Jul 2026; secondary).
- Law: CoSS Chapter III; EPF/EPS/EDLI Schemes 2026 (G.S.R. 525/527/526(E), 29 Jun 2026; numbers secondary). Source: EPFOFAQ Q13.
- enacted | rates VERIFIED-OFFICIAL; notification numbers SECONDARY-ONLY | TY 2026-27

### PF-AT-CEILING
- Values: at ₹25,000: employee 3,000; EPS 2,083; employer EPF 917; EDLI 125; admin 125. At ₹15,000: 1,800 / 1,250 / 550 / 75 / 75.
- Source: EPFOFAQ Q13; https://www.pib.gov.in/PressReleasePage.aspx?PRID=2313829&lang=2&reg=48
- illustrative | VERIFIED-OFFICIAL | from Oct 2026 wage month

### PF-SEPT-2026-SPLIT
- Values: September 2026 computed in two parts, 1-16 (old ceiling) and 17-30 (new), in one ECR; due 15 October. Above the ceiling, contribution is generally restricted unless already contributing on higher wages; existing higher-wage arrangements continue.
- Source: EPFOFAQ Q7, Q8, Q21, Q22.
- enacted (guidance) | VERIFIED-OFFICIAL

### PF-EDLI-MAX
- Values: maximum assurance benefit remains ₹7 lakh. Government EPS contribution stays 1.16% up to ₹15,000.
- Source: EPFOFAQ Q37, Q38.
- enacted | VERIFIED-OFFICIAL

### PF-INTEREST-2526
- Values: **8.25% for FY 2025-26** (latest declared). FY 2026-27 not declared.
- Source: https://newsonair.gov.in/epfo-notifies-8-25-interest-rate-on-epf-deposits-for-fy-2025-26/ ; EPFOFAQ Q47; CBT: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2234502&lang=2&reg=3
- published about 1 Jul 2026 | enacted | VERIFIED-OFFICIAL | FY 2025-26

---

## 6. Central Government pay

### CPC7-MATRIX-ENTRY
- Values (first cell, ₹ per month):

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Pay | 18,000 | 19,900 | 21,700 | 25,500 | 29,200 | 35,400 | 44,900 | 47,600 | 53,100 | 56,100 |

| Level | 11 | 12 | 13 | 13A | 14 | 15 | 16 | 17 | 18 |
|---|---|---|---|---|---|---|---|---|---|
| Pay | 67,700 | 78,800 | 1,23,100 | 1,31,100 | 1,44,200 | 1,82,200 | 2,05,400 | 2,25,000 | 2,50,000 |

- Law: CCS (Revised Pay) Rules 2016, Schedule Part A (G.S.R. 721(E)), as amended by G.S.R. 592(E).
- Source: https://www.txcindia.gov.in/html/7thCPC_revisedpayrules25072016.pdf (original; L13 = 1,18,500). Amendment (third-party copy): https://www.dtf.in/wp-content/files/MOF_Notification_dated_15.06.2017-Central_Civil_Services_Revised_Pay_Amendment_Rules_2017.pdf
- published 25 Jul 2016 / 15 Jun 2017 | effective 1 Jan 2016 | enacted | VERIFIED-OFFICIAL except **L13 = SECONDARY-ONLY**

### CPC7-L13-ORIGINAL
- Values: Level 13 entry ₹1,18,500.
- Source: G.S.R. 721(E) (txcindia link above).
- superseded | VERIFIED-OFFICIAL

### CPC7-INCREMENT
- Values: increment = next cell down in the same Level (Rule 9); dates 1 January or 1 July, one per year (Rule 10). Cells approximate 3% with rounding, so **use the matrix cells, not `pay × 1.03`**.
- Source: txcindia link above.
- enacted | cell rule VERIFIED-OFFICIAL; "3%" UNVERIFIED

### DA-2026-01
- Values: **60%** of basic from 1 Jan 2026.
- Law: DoE OM 1/1(i)/2026-E.II(B), 22 Apr 2026. Source: https://www.icmr.gov.in/icmrobject/uploads/Circular/1777540003_da_wef01012026.pdf ; listed at https://doe.gov.in/orders-circulars/27 ; also recited in the 1 Jul OM.
- superseded from 1 Jul 2026 | VERIFIED-OFFICIAL

### DA-2026-07
- Values: **63%** of basic from 1 Jul 2026. Fractions of 50 paise and above round up. DA for 1 Jan 2027 not announced.
- Law: DoE OM 1/2(i)/2026-E.II(B), 29 Oct 2026. Source: https://doe.gov.in/files/circulars_document/7thCPCEng.pdf (file name is generic and may be overwritten) ; https://www.icmr.gov.in/icmrobject/uploads/Circular/1793863549_7thcpceng.pdf
- published 29 Oct 2026 | enacted | VERIFIED-OFFICIAL

### HRA-CG-2627
- Values at DA >50%: **X 30%, Y 20%, Z 10%** of basic pay; minimum ₹5,400 / ₹3,600 / ₹1,800. (Base 24/16/8; 27/18/9 above 25% DA.)
  X: Hyderabad, Delhi, Ahmedabad, Bengaluru, Greater Mumbai, Pune, Chennai, Kolkata (urban agglomerations). Y and Z per annexure.
- Law: DoE OM 2/5/2017-E.II(B), 7 Jul 2017. Source: https://doe.gov.in/files/cenetral-pay_document/HRA_Eng_1.pdf
- effective 1 Jul 2017 | enacted | VERIFIED-OFFICIAL (2017 annexure; later reclassifications not checked)

### TA-CG-RATES
- Values (per month, plus DA on the amount):

| Pay level | Listed cities | Other places |
|---|---|---|
| 9 and above | 7,200 | 3,600 |
| 3 to 8 | 3,600 | 1,800 |
| 1 and 2 | 1,350 | 900 |

  Level 14+ entitled to official car may instead take ₹15,750 + DA. Disabled employees: double, minimum ₹2,250 + DA. Not payable with government transport.
  Listed cities: Hyderabad, Patna, Delhi, Ahmedabad, Surat, Bengaluru, Kochi, Kozhikode, Indore, Greater Mumbai, Nagpur, Pune, Jaipur, Chennai, Coimbatore, Ghaziabad, Kanpur, Lucknow, Kolkata.
- Law: DoE OM 21/5/2017-E.II(B), 7 Jul 2017. Source (third-party copy): https://www.dtf.in/wp-content/files/MOF_O.M._dated_07.07.2017-Implementation_of_the_recommendations_of_the_7th_Central_Pay_Commission_relating_to_grant_of_Transport_Allowance_to_Central_Government_employees.pdf
- effective 1 Jul 2017 | enacted | **SECONDARY-ONLY**

### TA-CG-L12-24200
- Values: Level 1-2 with pay ≥₹24,200: ₹3,600 + DA (listed cities), ₹1,800 + DA (others).
- Law: DoE OM of 2 Aug 2017 (same file no.). Source: https://doe.gov.in/files/cenetral-pay_document/TPTA_Eng.pdf
- effective 1 Jul 2017 | enacted | VERIFIED-OFFICIAL

### NPS-CG-2627
- Values: employee 10%, Government 14% of basic + DA.
- Source: https://pfrda.org.in/schemes/national-pension-system/nps-for-central-government
- page dated Aug 2022 | enacted | VERIFIED-OFFICIAL

### UPS-CG-2627
- Values: employee 10% and Government matching 10% of basic + DA to individual corpus; additional estimated 8.5% to pool corpus (not an employee deduction). Assured payout 50% of 12-month average basic after 25 years; minimum ₹10,000 after 10 years; family payout 60%.
- Law: DFS Notification F. No. FX-1/3/2024-PR, 24 Jan 2025 (effective 1 Apr 2025). Source: https://pfrda.org.in/documents/33652/170175/Gazette_Notification+on+UPS.pdf ; https://financialservices.gov.in/sites/default/files/ups/2026-01/FAQs-UPS.pdf
- enacted | VERIFIED-OFFICIAL

### CGHS-SUBSCRIPTION
- Values: Level 1-5 ₹250; Level 6 ₹450; Level 7-11 ₹650; Level 12+ ₹1,000 per month.
- Law: MoHFW OM S.11011/11/2016-CGHS(P)/EHS, 9 Jan 2017 (start deferred to 1 Feb 2017).
- Source (copies): https://www.dtf.in/wp-content/files/MoHFW_O.M._dated_09.01.2017-Revision_of_rates_of_subscription_under_CGHS_due_to_revision_of_pay__allowances_and_pensionfamily_pension_on_account_of_7th_CPC_recommendations.pdf
- enacted | **SECONDARY-ONLY**; no later revision found

### CGEGIS-SUBSCRIPTION
- Values: monthly Group A ₹120, B ₹60, C ₹30, (D ₹15). Cover ₹15,000 per ₹15 unit (A ₹1,20,000; B ₹60,000; C ₹30,000).
- Law: CGEGIS 1980 as updated by DoE OM F.7(5)-EV/89, 15 May 1989; rates from 1 Jan 1990. Source: https://doe.gov.in/files/circulars_document/CGEGIS1980updating06102016.pdf
- enacted | VERIFIED-OFFICIAL (1990 rates)

### CGEGIS-CONTINUATION
- Values: 7th CPC's proposed hike was not accepted; old rates continue. Pay-level mapping often used: A = L10+, B = L6-9, C = L1-5.
- Source: (secondary) https://www.staffnews.in/2016/06/7th-cpc-recommendation-on-cgegis-is-no.html
- enacted | SECONDARY-ONLY

### CPC8-CONSTITUTION
- Values: Chair Justice Ranjana Prakash Desai; Part-time Member Prof. Pulak Ghosh; Member-Secretary Pankaj Jain. Terms of reference notified. Report within **18 months of constitution** (about early May 2027, our arithmetic). Interim reports are permitted.
- Law: Resolution F. No. 01-01/2025-E.III(A), 3 Nov 2025. Source: https://cdnbbsr.s3waas.gov.in/s354b2b21af94108d83c2a909d5b0a6a50/uploads/2026/01/202601081237620179.pdf ; https://www.pib.gov.in/PressReleasePage.aspx?PRID=2183289&lang=1&reg=1
- published 3 Nov 2025 | enacted | VERIFIED-OFFICIAL

### CPC8-STATUS-2026-12-31
- Values: no report submitted as of Lok Sabha answers of 10 Aug 2026. No interim report, effective date or fitment factor found announced up to 31 Dec 2026.
- Source: https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3571_uBzBwv.pdf ; https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3456_qBmmiX.pdf
- **Any fitment factor or 1 Jan 2026 effective date in the product is illustrative only.** | position at 10 Aug VERIFIED-OFFICIAL (extract); absence after that UNVERIFIED

---

## 7. Union Budget 2027

### BUDGET-2027-DATE
- Values: no official presentation date announced as of 31 Dec 2026. 1 February 2027 is expected by convention. No Budget 2027 tax change exists yet. Pre-budget consultations were held 16-26 Nov 2026.
- Source: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2342200&lang=2&reg=48 (consultations, extract)
- proposed (nothing published) | date **UNVERIFIED**

---

## 8. Equity compensation

### ESOP-TAXPOINT-2627
- Values: perquisite = FMV on the **date the option is exercised** − amount paid; taxed on allotment/transfer. RSUs follow the same specified-security rule in practice (our reading).
- Law: s.17(1)(d), 17(4)(h). Source: ACT.
- enacted | VERIFIED-OFFICIAL (RSU application: interpretation) | TY 2026-27

### ESOP-FMV-LISTED
- Values: listed on a recognised stock exchange (SCRA s.2(f), so Indian exchanges): average of opening and closing price on exercise date; if several exchanges, the highest-volume one; if no trade, closest preceding closing price.
- Law: Rule 15(6)(a)-(c), 15(8). Source: RULES26.
- enacted | VERIFIED-OFFICIAL | TY 2026-27

### ESOP-FMV-UNLISTED-FOREIGN
- Values: not listed on a recognised stock exchange (includes shares listed only abroad): value by a SEBI Category I merchant banker on the "specified date" = exercise date or an earlier date not more than 180 days before it. Non-equity specified securities: merchant banker value.
- Law: Rule 15(6)(d), (7), (8)(g), (l). Source: RULES26.
- enacted | VERIFIED-OFFICIAL | TY 2026-27

### ESOP-STARTUP-DEFERRAL
- Values: eligible start-up (s.140): tax due within 14 days after the earliest of 60 months from end of the tax year, sale of the shares, or leaving the employer.
- Law: s.289(3), s.392(3). Source: ACT.
- enacted | VERIFIED-OFFICIAL | TY 2026-27

### CG-HOLDING-PERIOD
- Values: long term after **12 months** for securities listed in India, UTI units, equity MF units, zero-coupon bonds; otherwise after **24 months** (including unlisted and foreign-listed shares).
- Law: s.2(101). Source: ACT.
- enacted | VERIFIED-OFFICIAL | TY 2026-27

### CG-LISTED-INDIA
- Values: STCG (STT-paid) 20%; LTCG 12.5% on gains above ₹1,25,000. Plus surcharge (capped 15%) and cess.
- Law: s.196, s.198. Source: ACT.
- enacted | VERIFIED-OFFICIAL | TY 2026-27

### CG-UNLISTED-FOREIGN
- Values: LTCG 12.5% without indexation and without the ₹1.25L exemption; STCG at slab rates. (Special land/building comparison rule does not apply to shares.)
- Law: s.197; slab rates for STCG. Source: ACT.
- enacted | VERIFIED-OFFICIAL (application to foreign shares is our reading) | TY 2026-27

---

## 9. Privacy, consumer, GST

### DPDP-PHASE-1
- Values: from 13 Nov 2025: Act ss.1(2), 2, 18-26, 35, 38-43, 44(1), (3); Rules 1, 2, 17-21 (Board and definitions).
- Law: DPDP Act 2023; G.S.R. 843(E) and DPDP Rules 2025 G.S.R. 846(E). Source (secondary) for the section list.
- published 13 Nov 2025 | enacted | SECONDARY-ONLY (section list)

### DPDP-PHASE-2
- Values: **13 Nov 2026**: Consent Manager registration (s.6(9), s.27(1)(d), Rule 4). Applicant net worth at least ₹2 crore.
- Source: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2336151&lang=1&reg=48
- published 14 Nov 2026 | enacted | VERIFIED-OFFICIAL (date); section numbers SECONDARY-ONLY

### DPDP-PHASE-3
- Values: **13 May 2027**: Data Principal rights, Data Fiduciary obligations, Board inquiry and penalty processes (Rules 3, 5-16, 22, 23).
- Source: same PIB release. Secondary reports say a proposal to shorten the timeline was never notified.
- enacted, not yet in force | VERIFIED-OFFICIAL (date); rule numbers SECONDARY-ONLY

### ECOM-AMEND-2026
- Values: Consumer Protection (E-Commerce) (Amendment) Rules 2026 in force **1 January 2027**: National Consumer Helpline partnership; copy of complaint to complainant; no search manipulation; sponsored listings labelled; price cuts show prior price (lowest in preceding 30 days); Dark Patterns Guidelines 2023 compliance, yearly self-audit and displayed certificate. Base 2020 Rules already require entity details, grievance officer, acknowledgement in 48 hours and resolution within one month (base-rule timelines not re-read in an official source).
- Law: Consumer Protection Act 2019; E-Commerce Rules 2020 as amended. Source: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2308759&lang=1&reg=3 ; https://consumeraffairs.gov.in/public/upload/files/E%20Commerce%20Amendment%20Rules%202026_1789127949.pdf
- published 9-10 Sep 2026 | enacted | VERIFIED-OFFICIAL (amendments, date) | owner action: legal view on applicability to paid digital reports

### GST-THRESHOLD-SERVICES (owner note)
- Values: registration threshold ₹20 lakh aggregate turnover for services; ₹10 lakh in Manipur, Mizoram, Nagaland, Tripura. Inter-state service suppliers below the threshold are exempt from compulsory registration (Notif. 10/2017-IT). Other s.24 cases can still compel registration (e.g. e-commerce operator situations). Confirm with a CA.
- Law: CGST Act s.22, s.24. Source: https://gstcouncil.gov.in/sites/default/files/e-version-gst-flyers/Registration_under_GST_Law_new.pdf ; https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter6/section22_v1.00.html
- flyer date n/c | enacted | VERIFIED-OFFICIAL (flyer; later changes not exhaustively checked)

---

## 10. Professional tax (salaried)

Constitutional cap: ₹2,500 a year per person (Art. 276(2)).

### PT-MH
- Values: men: ≤7,500 nil; 7,501-10,000 ₹175; above 10,000 ₹200 (₹300 in February). Women: ≤25,000 nil; above ₹200 (₹300 in February).
- Law: Maharashtra PT Act 1975, Schedule I. Source: https://mahagst.gov.in/public/uploads/menufiles/PT%20Rate%20Schedule%20updated%20upto%2031.03.2025%20%281%29%20%281%29.pdf
- effective 1 Apr 2023 | enacted | VERIFIED-OFFICIAL

### PT-KA
- Values: monthly salary ₹25,000 and above: ₹200 (₹300 in February); below: nil.
- Law: Karnataka PT Act 1976 Schedule Sl. 1, amended by Act 33 of 2025 (amounts) and Act 14 of 2023 (threshold). Act 22 of 2026 (27 Mar 2026) amends return filing only, not the salaried rate. Sources: https://erajyapatra.karnataka.gov.in/WriteReadData/2025/8459.pdf ; https://ptax.karnataka.gov.in/ptemployer/FAQ (salaried monthly gross less than ₹25,000 exempt from 01/04/2023; ₹25,000 and above liable); https://www.gst.karnataka.gov.in/latestupdates/PTRules01426.pdf
- published 15 Apr 2025 | effective 1 Apr 2025 | enacted | VERIFIED-OFFICIAL

### PT-WB-FROM-2026-10
- Values: ≤20,000 nil; 20,001-30,000 ₹100; 30,001-50,000 ₹140; 50,001-1,00,000 ₹170; above 1,00,000 ₹208 per month.
- Law: Notification 1607-F.T., 16 Sep 2026. Source: https://professiontax.wb.gov.in/assets_file/NEW_SCHEDULE_1607_F.T.pdf
- published 16 Sep 2026 | effective **1 Oct 2026** (salaried entry) | enacted | VERIFIED-OFFICIAL

### PT-WB-PRE-2026-10
- Values: ≤10,000 nil; 10,001-15,000 ₹110; 15,001-25,000 ₹130; 25,001-40,000 ₹150; above 40,000 ₹200.
- Source (secondary for old table).
- superseded from 1 Oct 2026 | SECONDARY-ONLY | applies April-September 2026

### PT-TN-CHENNAI
- Values: **half-yearly** gross income: ≤21,000 nil; 21,001-30,000 ₹180; 30,001-45,000 ₹425; 45,001-60,000 ₹930; 60,001-75,000 ₹1,025; above 75,000 ₹1,250. Deducted in August and January.
- Law: TN Urban Local Bodies Act 1998 s.117-C; Rules 2023 r.277. Local-body levy: **other towns may differ**. Source: https://www.chennaicorporation.gov.in/gcc/pdf/PT_Press_Release.pdf
- published 4 Aug 2026 | effective 2nd half 2024-25 | enacted | VERIFIED-OFFICIAL (Chennai only)

### PT-TG
- Values: monthly ≤15,000 nil; 15,001-20,000 ₹150; above 20,000 ₹200.
- Law: Telangana PT Act 1987, First Schedule. Source: https://www.tgct.gov.in/tgportal/AllActs/APPT/APPTSchedule.aspx
- page "as amended upto date" | enacted | VERIFIED-OFFICIAL

### PT-GJ
- Values: monthly ≤12,000 nil; above ₹200.
- Law: Notification GHN-35-PFT-2022-S.3(2)(10)-Th. Source: https://commercialtax.gujarat.gov.in/vatwebsite/download/cir_noti/NOTI/Profession_Tax_NOTI_08042022.pdf
- published 8 Apr 2022 | effective 1 Apr 2022 | enacted | VERIFIED-OFFICIAL

### PT-HR-NONE
- Values: Haryana levies no professional tax.
- Source: https://investharyana.in/content/pdfs/Professional%20Tax-%20Haryana.pdf (memo 1657/ST-1, 8 Jul 2019)
- enacted position | VERIFIED-OFFICIAL (as at 2019 memo)

### PT-DL-UP-NONE
- Values: Delhi and Uttar Pradesh levy no professional tax.
- Source (secondary): https://www.offrd.co/landing/statutory/professional-tax-slab-rates-india-state-wise.html ; https://www.finoveda.com/law-library/labour/state-levies
- SECONDARY-ONLY

Other levying states and UTs are not covered here. Do not show ₹0 for an unlisted state.

---

## Maintenance triggers

| When | Re-check |
|---|---|
| Early 2027 (Budget) | All of section 1; do not apply proposals before enactment |
| 1 Apr 2027 | Tax year roll-over; West Bengal schedule has further provisions from this date |
| March-April 2027 | DA from 1 Jan 2027; EPF interest for FY 2026-27 |
| 13 May 2027 | DPDP duties |
| About May 2027 | 8th CPC report |
| Ongoing | State Labour Code rules; EPFO circulars; state PT notifications |

## Addendum: sources read while building the job switch tools (31 December 2026)

- Official Form 122: https://www.incometaxindia.gov.in/documents/20117/16508534/form-no-122.pdf
- Official Form 124: https://www.incometaxindia.gov.in/documents/20117/16508534/form-no-124.pdf
- Form 122 timing: the guidance note expects it by 31 March; the FAQ says there is no time limit. The page states both.
- The salary-updates hub maps old section 115BAC (ITA 1961) to s.202. The old number was not re-verified against an official 1961 Act text in this session.

## Addendum: government pay (31 December 2026)

- The full 7th CPC pay matrix was extracted by script from the official 2016 rules. Level 13 uses the 2017 amended column, read from a third-party copy, and is labelled unconfirmed. Amendments after June 2017 were not checked.
- UPS shorter-service and corpus-shortfall rules were read from the official 24 January 2025 notification.
