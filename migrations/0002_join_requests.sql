-- Separate Cloudflare D1 schema for storing IEEE SB MBITS Join / Support Request form submissions
-- Apply with:
--   npx wrangler d1 execute ieee-join-requests-db --remote --file=./migrations/0002_join_requests.sql

CREATE TABLE IF NOT EXISTS join_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  department TEXT,
  semester TEXT,
  message TEXT,
  admin_email_sent INTEGER NOT NULL DEFAULT 0,
  user_email_sent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_join_requests_email
  ON join_requests (email);

CREATE INDEX IF NOT EXISTS idx_join_requests_created_at
  ON join_requests (created_at);
