-- 0001 payments: catalogue, orders, attempts, verified transactions, entitlements,
-- report fulfilments, refunds, webhook events, audit log, rate limits.
-- Rollback: 0001_payments.down.sql (destructive). No table holds salary inputs.

CREATE TABLE products (
  id           text    PRIMARY KEY,
  name         text    NOT NULL,
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  currency     text    NOT NULL CHECK (currency = 'INR'),
  -- Only 'checkout' products can be ordered here.
  channel      text    NOT NULL CHECK (channel IN ('checkout', 'external', 'pilot'))
);

-- Must match lib/reports/catalogue.ts (tests compare them). A price change needs a new migration.
INSERT INTO products (id, name, amount_paise, currency, channel) VALUES
  ('salary-report',       'Salary or payslip report',        9900, 'INR', 'checkout'),
  ('offer-report',        'Offer comparison report',        14900, 'INR', 'checkout'),
  ('negotiation-pack',    'Negotiation pack',               24900, 'INR', 'checkout'),
  ('personalised-review', 'Personalised job offer review',  49900, 'INR', 'external'),
  ('recruiter-monthly',   'Recruiter plan (monthly pilot)', 99900, 'INR', 'pilot');

CREATE TABLE orders (
  id                   text        PRIMARY KEY CHECK (id ~ '^se_[0-9a-f]{32}$'),
  product_id           text        NOT NULL REFERENCES products (id),
  amount_paise         integer     NOT NULL CHECK (amount_paise > 0),
  currency             text        NOT NULL CHECK (currency = 'INR'),
  status               text        NOT NULL CHECK (status IN
                         ('created', 'failed', 'cancelled', 'paid', 'partially_refunded', 'refunded')),
  provider             text        NOT NULL CHECK (provider IN ('razorpay', 'test')),
  mode                 text        NOT NULL CHECK (mode IN ('test', 'live')),
  provider_order_id    text        NOT NULL,
  provider_payment_id  text,
  access_key_hash      text        NOT NULL CHECK (length(access_key_hash) = 64),
  idempotency_key_hash text        UNIQUE CHECK (length(idempotency_key_hash) = 64),
  verified_by          text        CHECK (verified_by IN ('checkout-signature', 'webhook', 'reconciliation')),
  created_at           timestamptz NOT NULL,
  updated_at           timestamptz NOT NULL,
  UNIQUE (provider, provider_order_id),
  -- The simulator can never produce a live order.
  CHECK (provider <> 'test' OR mode = 'test'),
  CHECK (status <> 'paid' OR (verified_by IS NOT NULL AND provider_payment_id IS NOT NULL))
);
CREATE INDEX orders_provider_payment ON orders (provider, provider_payment_id);
CREATE INDEX orders_created_at ON orders (created_at);

CREATE TABLE payment_attempts (
  id                  bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id            text        NOT NULL REFERENCES orders (id),
  provider_payment_id text        NOT NULL,
  outcome             text        NOT NULL CHECK (outcome IN ('succeeded', 'failed')),
  source              text        NOT NULL CHECK (source IN ('webhook', 'checkout-signature', 'reconciliation')),
  created_at          timestamptz NOT NULL,
  UNIQUE (order_id, provider_payment_id, outcome)
);

-- Verified captured payments. A second capture on one order is kept as a duplicate to refund.
CREATE TABLE transactions (
  provider            text        NOT NULL,
  provider_payment_id text        NOT NULL,
  order_id            text        NOT NULL REFERENCES orders (id),
  amount_paise        integer     NOT NULL CHECK (amount_paise > 0),
  currency            text        NOT NULL,
  is_duplicate        boolean     NOT NULL,
  verified_by         text        NOT NULL CHECK (verified_by IN ('checkout-signature', 'webhook', 'reconciliation')),
  verified_at         timestamptz NOT NULL,
  PRIMARY KEY (provider, provider_payment_id)
);
CREATE UNIQUE INDEX transactions_one_primary_per_order ON transactions (order_id) WHERE NOT is_duplicate;
CREATE INDEX transactions_verified_at ON transactions (verified_at);

CREATE TABLE entitlements (
  order_id      text        PRIMARY KEY REFERENCES orders (id),
  product_id    text        NOT NULL REFERENCES products (id),
  granted_at    timestamptz NOT NULL,
  revoked_at    timestamptz,
  revoke_reason text
);

-- One row per generation attempt. Holds the report type only: never inputs or output.
CREATE TABLE report_fulfilments (
  id           bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id     text        NOT NULL REFERENCES entitlements (order_id),
  report_type  text        NOT NULL,
  status       text        NOT NULL CHECK (status IN ('pending', 'generated', 'failed')),
  requested_at timestamptz NOT NULL,
  completed_at timestamptz,
  byte_size    integer
);
CREATE INDEX report_fulfilments_order ON report_fulfilments (order_id);

CREATE TABLE refunds (
  provider            text        NOT NULL,
  provider_refund_id  text        NOT NULL,
  order_id            text        NOT NULL REFERENCES orders (id),
  provider_payment_id text        NOT NULL,
  amount_paise        integer     NOT NULL CHECK (amount_paise > 0),
  status              text        NOT NULL CHECK (status IN ('processed', 'failed')),
  recorded_at         timestamptz NOT NULL,
  PRIMARY KEY (provider, provider_refund_id)
);
CREATE INDEX refunds_payment ON refunds (provider, provider_payment_id);

-- Provider event ids are unique, which makes webhook processing idempotent.
-- Raw payloads are not stored: they carry the payer's email and phone number.
CREATE TABLE webhook_events (
  provider       text        NOT NULL,
  event_id       text        NOT NULL,
  event_type     text        NOT NULL,
  payload_sha256 text        NOT NULL,
  order_id       text,
  outcome        text        NOT NULL,
  received_at    timestamptz NOT NULL,
  PRIMARY KEY (provider, event_id)
);

CREATE TABLE audit_log (
  id          bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at timestamptz NOT NULL,
  actor       text        NOT NULL CHECK (actor IN ('buyer', 'webhook', 'reconciliation', 'system', 'operator')),
  action      text        NOT NULL,
  order_id    text,
  -- A fixed set of keys, so free-form data (such as salary figures) cannot be logged.
  detail      jsonb       NOT NULL DEFAULT '{}'::jsonb CHECK (
                detail - ARRAY['from', 'to', 'outcome', 'reference', 'provider', 'mode', 'product'] = '{}'::jsonb
                AND length(detail::text) <= 400)
);
CREATE INDEX audit_log_order ON audit_log (order_id);

CREATE FUNCTION audit_log_is_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only';
END;
$$;

CREATE TRIGGER audit_log_no_change BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_is_append_only();
CREATE TRIGGER audit_log_no_truncate BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_is_append_only();

-- Fixed-window counters shared by all server instances. Buckets hold a keyed hash, not an IP.
CREATE TABLE rate_limits (
  bucket       text        NOT NULL,
  window_start timestamptz NOT NULL,
  hits         integer     NOT NULL,
  PRIMARY KEY (bucket, window_start)
);
