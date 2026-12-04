CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, account_id TEXT, expires_at TEXT);
CREATE INDEX IF NOT EXISTS sessions_account ON sessions(account_id);
CREATE TABLE IF NOT EXISTS oauth_states (state TEXT PRIMARY KEY, back TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS rate_limits (k TEXT, seen_at TEXT);
CREATE INDEX IF NOT EXISTS rate_limits_k ON rate_limits(k);
