-- Rollback for 0001_payments. DESTROYS every order, transaction, refund and audit record.
-- Take a database backup first. Run only through:
--   npx tsx scripts/db-migrate.ts down --yes            (refused when orders exist)
--   npx tsx scripts/db-migrate.ts down --yes --destroy-data
-- To stop selling without losing records, set NEXT_PUBLIC_ENABLE_PAID_REPORTS=false instead.

DROP TABLE rate_limits;
DROP TABLE audit_log;
DROP FUNCTION audit_log_is_append_only();
DROP TABLE webhook_events;
DROP TABLE refunds;
DROP TABLE report_fulfilments;
DROP TABLE entitlements;
DROP TABLE transactions;
DROP TABLE payment_attempts;
DROP TABLE orders;
DROP TABLE products;
