CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, account_id TEXT, plan TEXT, status TEXT, created_at TEXT);
CREATE INDEX IF NOT EXISTS orders_account ON orders(account_id);
CREATE TABLE IF NOT EXISTS plans (account_id TEXT PRIMARY KEY, tier TEXT, renews_at TEXT);
CREATE TABLE IF NOT EXISTS accounts (account_id TEXT PRIMARY KEY, email TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS analyze_results (account_id TEXT, idem TEXT, answer TEXT, created_at TEXT);
