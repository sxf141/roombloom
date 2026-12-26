-- Room Pass non-expiring credits, Stripe customer mapping, and webhook idempotency
CREATE TABLE IF NOT EXISTS pass_credits (
  account_id TEXT PRIMARY KEY,
  balance INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stripe_customers (
  account_id TEXT PRIMARY KEY,
  stripe_customer_id TEXT NOT NULL UNIQUE,
  email TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS stripe_customers_cid ON stripe_customers(stripe_customer_id);

CREATE TABLE IF NOT EXISTS stripe_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  received_at TEXT NOT NULL
);
