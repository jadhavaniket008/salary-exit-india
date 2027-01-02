# Security and privacy

This records what the code does. It is not a compliance claim. Legal wording needs professional review.

| Area | State |
|---|---|
| Salary inputs | Calculated in the browser; not stored, except Salary Wrapped entries the user chooses to save in `localStorage` |
| Payslips | Typed, pasted, `.txt`, `.csv`, PDF or image; size limits; identifier patterns masked, names are not; processing stays in the browser |
| Share cards and links | Exact values hidden by default; links carry fixed scenario ids |
| Analytics | Allowlisted keys and short values only |
| CSV export | Formula injection protection |
| Payments | Fail closed; server-side pricing; webhook signature and idempotency; download tokens signed and expiring. No sale is possible while the flag, database or secrets are missing |
| Survey | Fail closed; bands only; 503 unless flag, database, secret and migrations are present |
| Recruiter API | 503 by default; hashed keys compared in constant time; 60 requests a minute per instance |
| Secrets | Environment variables only |
| Refund policy | Page exists and states that SalaryExit report sales are off; legal review still required |

## Not done

- No authentication, organisations or roles, so there is no tenant isolation to test.
- Survey retention, withdrawal and abuse review cannot run in production until collection is deliberately enabled.
- No dependency audit or penetration test was run in this session.
- Grievance contact remains the email on the privacy page.
- DPDP main duties start 13 May 2027 (source register).
