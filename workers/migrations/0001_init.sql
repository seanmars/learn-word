-- 一個 space 是一份獨立的單字列表. key 只儲存 SHA-256 hash.
CREATE TABLE spaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  key_rotated_at TEXT NOT NULL,
  -- 單字列表的 JSON. 還沒有同步過時是 NULL.
  data TEXT,
  -- 每次寫入加 1, 用來偵測寫入衝突.
  version INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT
);
