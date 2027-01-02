# 17 — Salary dataset register (1 January 2027)

This register records what SalaryExit may reuse for salary benchmarking. Publicly readable is not treated as commercially reusable. PLFS unit-level files from the microdata catalogue were not downloaded or ingested.

Last verified: 1 January 2027.

## Commercial licensing requirements

| Rule | Source | What SalaryExit does |
|---|---|---|
| GSDD 2026 Category A open access includes NSS reports and factsheets, free without registration | [GSDD 2026 Gazette](https://www.mospi.gov.in/uploads/acts_and_policies/acts_and_policies1778231030122_a1a3ee77-e36d-4895-8da5-b294751cbb1a_272304_(1).pdf), [MoSPI FAQ](https://mospi.gov.in/faq) | Use published PLFS report tables only |
| Category B unit-level NSS data needs registration; free only for non-commercial use; priced for commercial use | Same GSDD and FAQ. Catalogue 284 is PLFS CY2025 unit-level metadata | Do not download or ingest. Commercial use would need MoSPI authorisation and payment. No purchase was made |
| Category A reuse, with attribution, is allowed for commercial or non-commercial purposes; modified data must be marked modified and not presented as official MoSPI figures; no logos or endorsement | [MoSPI copyright policy](https://www.mospi.gov.in/CopyrightPolicy) | Attribute MoSPI; label SalaryExit adaptations |
| Income Tax Department material may be reproduced accurately with prominent acknowledgement | [ITD copyright policy](https://www.incometaxindia.gov.in/copyright-policy) | Reproduce published bands with attribution |
| ILO datasets published on or after 3 May 2023 are CC BY 4.0; microdata restricted to ILO use is excluded | [ILO rights and permissions](https://www.ilo.org/rights-and-permissions) | Store published ILOSTAT observations; label the adaptation |
| Stack Overflow survey data are ODbL 1.0 and DbCL 1.0, with share-alike | [StackExchange/Survey README](https://github.com/StackExchange/Survey) | Excluded until the owner reviews share-alike and a verified India aggregate is computed from the official file |

## Source register

### 1. MoSPI PLFS published reports and factsheets

| Field | Record |
|---|---|
| Publisher | Ministry of Statistics and Programme Implementation, National Statistics Office |
| Dataset name | Periodic Labour Force Survey Annual Report, Calendar Year 2025 |
| Exact URL | https://mospi.gov.in/uploads/publications_reports/publications_reports1780040415321_0624fb13-fb47-40bc-b470-7c7e9635c3ef_PLFS_2025_F_REV_29052026.pdf |
| Publication date | March 2026; revised file dated 29 May 2026 |
| Reference period | January–December 2025; first-visit schedules |
| Population | Regular wage/salaried employees in current weekly status |
| Measurement definition | Average wage/salary earnings during the preceding calendar month |
| Geography | All India, with rural, urban and combined splits |
| Applicable licence | GSDD 2026 Category A; MoSPI copyright policy |
| Commercial use status | Permitted with attribution; modified figures must not be presented as official MoSPI figures |
| Attribution requirements | Credit MoSPI / NSO and the PLFS 2025 annual report |
| Data quality limitations | 2025 sampling redesign; 2025 may not be strictly comparable with 2022–2024. Statement 11 publishes rounded integers |
| Aggregation level | Published national averages |
| Last verified date | 1 January 2027 |
| Integration status | Integrated as Statement 11 historical series in `data/benchmarks/mospi/plfs-statement-11-historical.json` |

Statement 11 all-India person averages, verified against the annual report: 2025 rural 17,841; urban 26,247; rural+urban 22,699. 2024: 17,077 / 24,744 / 21,455. 2023: 16,262 / 23,672 / 20,408. 2022: 15,152 / 22,529 / 19,316.

### 2. MoSPI aggregate statistical tables

| Field | Record |
|---|---|
| Publisher | MoSPI / NSO |
| Dataset name | PLFS 2025 Appendix A Table 38 and Table 51 |
| Exact URL | https://www.mospi.gov.in/uploads/documents/publicationsReports/APPENDIX-A/Table__38.xlsx and https://www.mospi.gov.in/uploads/documents/publicationsReports/APPENDIX-A/Table__51.xlsx |
| Publication date | Appendix to the PLFS 2025 annual report |
| Reference period | Calendar Year 2025 |
| Population | Regular wage/salaried employees in CWS |
| Measurement definition | Average preceding-calendar-month earnings, two decimal rupees |
| Geography | Table 38: each State/UT and all India. Table 51: all-India occupation divisions |
| Applicable licence | Category A published aggregate table |
| Commercial use status | Permitted with attribution |
| Attribution requirements | Credit MoSPI PLFS 2025 Appendix A |
| Data quality limitations | State sample sizes are not in Table 38. Chandigarh rural female, rural person and urban male cells are blank in the official file and were not filled. Occupation estimates may have high sampling fluctuations |
| Aggregation level | State/UT and NCO-2015 1-digit occupation |
| Last verified date | 1 January 2027 |
| Integration status | Integrated. All-India rural+urban person Table 38 = 22,698.65, sample 123,782. Table 51 managers person = 50,408.21, sample 5,273 |

Not found in the published PLFS 2025 earnings tables reviewed: regular-salaried earnings by age; regular-salaried monthly earnings by industry. Table 52 is casual-labour daily wages by industry and was not used as a salaried benchmark.

### 3. PLFS Calendar Year 2025 unit-level microdata

| Field | Record |
|---|---|
| Publisher | MoSPI |
| Dataset name | Periodic Labour Force Survey (PLFS), Calendar Year 2025 (Jan–Dec 25) |
| Exact URL | https://microdata.gov.in/nada/index.php/catalog/284 |
| Publication date | Catalogue created 27 March 2026 |
| Reference period | January–December 2025 |
| Population | Surveyed persons |
| Measurement definition | Unit-level survey records, including `ern_reg` |
| Geography | India |
| Applicable licence | GSDD 2026 Category B registered microdata |
| Commercial use status | Not permitted without commercial authorisation and payment |
| Attribution requirements | Not applicable while unused |
| Data quality limitations | Person-level records; not a published aggregate |
| Aggregation level | Unit level |
| Last verified date | 1 January 2027 |
| Integration status | Excluded. Not downloaded |

Dictionary: https://microdata.gov.in/nada/index.php/catalog/284/data-dictionary/F2

### 4. Income Tax Department statistical reports

| Field | Record |
|---|---|
| Publisher | Income Tax Department, Ministry of Finance |
| Dataset name | Income Tax Return Statistics, Assessment Year 2023-24, Version 1.0 |
| Exact URL | https://www.incometaxindia.gov.in/documents/d/guest/approved-version-income-tax-return-statistics-for-the-ay-2023-24-pdf |
| Publication date | June 2024; site release listed 16 July 2024 |
| Reference period | AY 2023-24; returns captured up to 31 May 2024 |
| Population | Individual returns selected after consistency rules: 75,461,286 |
| Measurement definition | Salary income under the head “Salaries” as computed in the return |
| Geography | All India filers |
| Applicable licence | ITD copyright policy: accurate reproduction with acknowledgement |
| Commercial use status | Permitted with attribution; not presented as population earnings |
| Attribution requirements | Credit the Income Tax Department and the AY 2023-24 statistics |
| Data quality limitations | Filer population only. 37,496,482 individual returns report zero salary. Within-band averages must not be averaged into a headline national salary |
| Aggregation level | Published salary-income bands, Table 2.2 |
| Last verified date | 1 January 2027 |
| Integration status | Integrated as band placement, not as a PLFS comparison |

### 5. ILOSTAT

| Field | Record |
|---|---|
| Publisher | International Labour Organization |
| Dataset name | Average monthly earnings of employees by sex and currency, EAR_EMTA_SEX_CUR_NB |
| Exact URL | https://rplumber.ilo.org/data/indicator/?format=.csv&id=EAR_EMTA_SEX_CUR_NB_A&ref_area=IND |
| Publication date | ILOSTAT observation file retrieved 1 January 2027 |
| Reference period | Calendar years 2022–2025 stored; earlier years exist in the source file |
| Population | Employees; ILO processing of PLFS (source BA:14121) |
| Measurement definition | Average monthly earnings of employees, local currency |
| Geography | India |
| Applicable licence | CC BY 4.0 for ILO datasets from 3 May 2023 |
| Commercial use status | Permitted with attribution; adaptation must not be presented as an official ILO figure |
| Attribution requirements | Credit ILO / ILOSTAT |
| Data quality limitations | Different measure and processing from MoSPI Table 38. 2025 person LCU = 22,219.99, which is not the PLFS 22,698.65 figure |
| Aggregation level | National, by sex |
| Last verified date | 1 January 2027 |
| Integration status | Stored as an independent series. Not used as the default PLFS comparison |

### 6. Stack Overflow Developer Survey

| Field | Record |
|---|---|
| Publisher | Stack Exchange, Inc. |
| Dataset name | Stack Overflow Annual Developer Survey |
| Exact URL | https://github.com/StackExchange/Survey |
| Publication date | Survey year files published by Stack Overflow |
| Reference period | Annual survey year |
| Population | Self-selected developers |
| Measurement definition | Respondent compensation fields in the official results file |
| Geography | Includes India among other countries |
| Applicable licence | ODbL 1.0 and DbCL 1.0 |
| Commercial use status | Share-alike applies. Not ingested |
| Attribution requirements | Would require ODbL attribution and share-alike if used |
| Data quality limitations | Self-selected; unit-level 2025 results file is large; third-party India medians were not used |
| Aggregation level | Respondent level in the official file |
| Last verified date | 1 January 2027 |
| Integration status | Excluded pending owner review |

### 7. Other sources

Private compensation websites were not scraped. Public pages on those sites were not treated as commercially reusable datasets.

### 8. SalaryExit voluntary anonymous contributions

| Field | Record |
|---|---|
| Publisher | SalaryExit India |
| Dataset name | Voluntary banded salary contributions |
| Exact URL | `/salary-benchmark-india` and `/api/survey` |
| Publication date | Not collecting |
| Reference period | Submission quarter, once enabled |
| Population | People who opt in after a calculation |
| Measurement definition | Banded annual salary, not exact pay |
| Geography | Broad region and optional city |
| Applicable licence | First-party, consent-based |
| Commercial use status | Not activated |
| Attribution requirements | Public figures, if ever published, must say “Based on voluntary SalaryExit contributions.” |
| Data quality limitations | Not representative of India. Rate-limit hashes of client address are identifying metadata |
| Aggregation level | Bands only |
| Last verified date | 1 January 2027 |
| Integration status | Implemented, fail-closed, collection off |

## Delivery notes

1. **Verified dataset inventory.** The files under `data/benchmarks/` and this register.
2. **Government statistics integrated.** PLFS 2025 Table 38 state and all-India averages; Table 51 occupation averages; Statement 11 historical all-India averages; ITD AY 2023-24 Table 2.2 bands.
3. **Excluded sources.** PLFS unit-level catalogue 284; Stack Overflow unit-level results; private compensation sites; unpublished age and regular-salaried industry earnings.
4. **Commercial licensing.** Category A PLFS tables with attribution; ITD reproduction with attribution; ILOSTAT CC BY 4.0. Category B commercial use needs MoSPI authorisation and payment. No dataset was purchased.
5. **Working benchmark routes.** `/salary-benchmark-india` compares compatible monthly reported earnings with published PLFS averages and still shows no percentile.
6. **Anonymous contributions.** Optional, consent-first, bands only, collection remains off.
7. **Privacy and statistical safeguards.** Under 30 suppressed; 30–99 broad; 100–249 median bands where valid; 250+ evaluated. Differencing protection withholds overlapping slices. Government and community figures stay separate.
8. **Test results.** On 1 January 2027: `npm test` passed 71 files and 744 tests. `npm run build` succeeded with 279 pages, including `/salary-benchmark-india`, `/salary-reality-check`, `/api/survey` and `/api/survey/aggregates`. Dataset validation reported no problems and no stale published records. Changed-file ESLint was clean. Full-repo `npm run lint` still reports 130 pre-existing problems unrelated to this change. Local production checks: `/salary-benchmark-india` compared ₹45,000 monthly reported earnings with the PLFS all-India 2025 average of ₹22,698.65; take-home and unconverted annual gross were refused as incompatible measures; Chandigarh rural showed an unavailable comparison with alternatives; the labelled annual conversion compared ₹5,40,000 / 12; `/salary-reality-check` showed surplus, savings rate, runway and an optional PLFS comparison; share summaries hid rupee amounts by default; `GET /api/survey` returned 404 and `GET /api/survey/aggregates` returned 503 while collection is off. Playwright `e2e/benchmark.spec.ts` and the salary-benchmark / salary-reality-check share-card checks passed on desktop and mobile against the production build on port 3141.
9. **Deployment requirements.** Keep `NEXT_PUBLIC_ENABLE_SALARY_SURVEY=false`. If collection is later enabled, apply migrations 0002 and 0003, set `SURVEY_TOKEN_SECRET`, and complete a privacy review. Published aggregates are static files and need no extra env var.
10. **Remaining owner actions.** Decide whether to commission Category B commercial access; review ODbL share-alike before any Stack Overflow use; complete privacy review before enabling contributions; refresh PLFS figures when the next annual tables are published.

SalaryExit 2.0 is not declared ready by this register.
