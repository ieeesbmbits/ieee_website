-- Cloudflare D1 schema for storing IEEE SB MBITS chatbot conversations
-- Apply with:
--   npx wrangler d1 execute ieee-chatbot-db --remote --file=./migrations/0001_chat_logs.sql

CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'model')),
  message TEXT NOT NULL,
  model TEXT,
  page_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session
  ON chat_messages (session_id, id);

CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at
  ON chat_messages (created_at);
