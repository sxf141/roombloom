CREATE TABLE IF NOT EXISTS usage_counters (account_id TEXT, month TEXT, used INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (account_id, month));
CREATE INDEX IF NOT EXISTS usage_counters_month ON usage_counters(month);
