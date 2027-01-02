# Salary intelligence

SalaryExit publishes verified government aggregates on `/salary-benchmark-india`. It still publishes no salary percentile, “typical” pay ranking, or SalaryExit community average.

## Sources

| Source | Status | Used for |
|---|---|---|
| MoSPI PLFS 2025 Table 38 and Table 51, Statement 11 | Published Category A aggregates | Location, occupation and historical average comparisons |
| Income Tax Return Statistics AY 2023-24 Table 2.2 | Published filer bands | Tax-return salary-income placement only |
| ILOSTAT EAR_EMTA_SEX_CUR_NB | CC BY 4.0 India employee earnings | Stored as a separate series; not mixed with PLFS |
| Anonymous survey bands (`survey_contributions`) | Collection off unless `NEXT_PUBLIC_ENABLE_SALARY_SURVEY=true`, Postgres is migrated, and `SURVEY_TOKEN_SECRET` is set | Future observed reports, after review |
| Calculator engines | Modelled estimates | Never treated as survey findings |
| Synthetic fixtures in `lib/intelligence/reports.ts` | Development and tests only | Checking suppression and templates |
| Stack Overflow survey and private compensation sites | Excluded | See `docs/salaryexit-v2/17-salary-dataset-register.md` |

## Templates

`lib/intelligence/reports.ts` defines five future report templates: India Salary Hike Report, Job Switch Compensation Report, Salary versus City Report, Technology Salary Report, and Remote Work Compensation Report. A template can publish a group only after at least 30 approved records fall in it. No placeholder research figures are published.

## Observed, modelled and official

Official means a published government or ILOSTAT aggregate. Observed means approved SalaryExit contribution bands, labelled “Based on voluntary SalaryExit contributions.” Modelled means a calculator example. The three stay separate.

## What the public pages show

`/salary-benchmark-india` compares compatible monthly reported earnings with published PLFS averages. `/salary-intelligence` remains noindexed and shows no synthetic counts on the production site.
