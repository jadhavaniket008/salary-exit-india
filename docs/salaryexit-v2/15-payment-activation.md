# Paid report payments — activation

One-time checkout for salary, offer and negotiation PDFs. No subscription and no stored salary inputs. Topmate personalised review is unchanged (`external` channel in `products`; outbound link only).

## What must exist before sales

| Piece | Location |
|---|---|
| Postgres at `DATABASE_URL` | Versioned SQL in `db/migrations/`; run `npx tsx scripts/db-migrate.ts up` |
| PDF renderer | `loadReportRenderer` in `lib/payments/renderer.ts` loads `renderReportPdf`. Sales still stay closed until the flag, database and secrets are set. |
| Secrets | `REPORT_TOKEN_SECRET` (≥32 chars), Razorpay test `rzp_test_…` keys + webhook secret, or local simulator secrets |
| Public flag | `NEXT_PUBLIC_ENABLE_PAID_REPORTS=true` — required for new orders only |

Service routes (status, download, webhooks for existing orders) still run when sales are off, as long as `DATABASE_URL` and secrets are set.

## Environment variables

See `.env.example` and `docs/DEPLOYMENT.md`. Summary:

- **`DATABASE_URL`** — `postgres://…` required; no in-memory store.
- **`PAYMENTS_PROVIDER`** — `razorpay` (default) or `test` (loopback simulator only).
- **`PAYMENTS_TEST_WEBHOOK_SECRET`** — when `test` provider; ≥32 chars.
- **`PAYMENTS_LIVE_MODE_ENABLED`** — must be `true` for `rzp_live_` keys; default off.
- **`PAYMENTS_LOCAL_E2E`** — `true` with loopback host so `next start` + simulator works locally (Playwright).
- **`PAYMENTS_ALLOW_TEST_CHECKOUT`** — `true` on Vercel preview only if you intentionally allow Razorpay **test** keys (never the simulator).

Live keys are refused unless `PAYMENTS_LIVE_MODE_ENABLED=true` and the deployment is production-shaped. The test provider and Razorpay test keys are refused on `VERCEL_ENV=production`, on hosts `salaryexit.in` / `www.salaryexit.in`, and on non-loopback hosts.

## Razorpay setup (test first)

1. Razorpay dashboard: create a webhook for `payment.captured`, `payment.failed`, `order.paid`, and refund events; copy the webhook secret.
2. Enable auto-capture on the test account.
3. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `REPORT_TOKEN_SECRET`, `DATABASE_URL`, then `NEXT_PUBLIC_ENABLE_PAID_REPORTS=true`.
4. Deploy; hit `/checkout` — should show real Pay button (not simulator).
5. Run `npx tsx scripts/payments-reconcile.ts --days 7` on a schedule; exit code `2` means mismatches (ids only in output).

Do not enable live keys until legal/refund copy is ready and `PAYMENTS_LIVE_MODE_ENABLED=true` is deliberately set.

## Operations

| Task | Command |
|---|---|
| Migrate up | `npx tsx scripts/db-migrate.ts up` |
| Migrate down (destructive) | `npx tsx scripts/db-migrate.ts down --yes` |
| Reconcile | `npx tsx scripts/payments-reconcile.ts [--days N]` |

## Behaviour guarantees (implemented)

- Server-side pricing from `lib/payments/products.ts` / DB `products` row.
- Idempotent webhooks (`webhook_events` unique on provider event id).
- Duplicate payment protection and failed-payment retry on the same order.
- Partial and full refunds adjust entitlements.
- Download: signed expiring token; salary figures sent only in the report POST; fulfilment rows count generations, not inputs.
- Rate limits and JSON body size caps on payment routes.
- Checkout pages `noindex`; not in `app/sitemap.ts`.
- Audit log append-only; no salary fields in any table.

## Local verification

```bash
npm run build
npm test
npx playwright test e2e/checkout-payments.spec.ts
```

Playwright (`e2e/payments-web-server.mjs`) starts PGlite on the wire, migrates, and runs `next start` on port **3133** with `PAYMENTS_PROVIDER=test`. Vitest covers the same flows in-process (`tests/payments-flow.test.ts`, `tests/payments-database.test.ts`).

## When the gate is closed

`/checkout` explains that paid reports are not on sale — no fake buy button. Free calculators and sample reports remain available.