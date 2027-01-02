# Release checklist

Nothing has been pushed or deployed. SalaryExit 2.0 is not ready. See `18-release-report.md`.

## Before release

- [ ] Review the SECONDARY and UNVERIFIED rows in the source register.
- [ ] Have privacy wording reviewed.
- [ ] Keep every new flag off.
- [ ] Deploy to a preview with a separate analytics ID.
- [ ] Try downloads, print, share cards and keyboard use on a real phone.
- [ ] Confirm `/robots.txt`, `/sitemap.xml` and canonicals use `https://www.salaryexit.in`.

## Order

The branch can ship as one release. Commits are separated by feature, but shared foundations mean releasing one group alone needs cherry-picking and another build.

The HRA correction (`ac72e04`) fixes wrong guidance that is live now and can be cherry-picked on its own.

## After release

- [ ] Smoke test the new routes and the changed calculators.
- [ ] Submit the sitemap.
- [ ] Watch Search Console and error logs.

## Rollback

Promote the previous deployment in Vercel. No data or schema changes need reversing.
