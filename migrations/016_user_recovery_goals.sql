-- Account-based recovery focus and goal, synced across signed-in devices.
CREATE TABLE IF NOT EXISTS user_recovery_goals (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  focus TEXT NOT NULL DEFAULT 'pornography'
    CHECK (focus IN ('pornography','smoking','alcohol','gambling','gaming','digital')),
  goal TEXT NOT NULL DEFAULT '' CHECK (length(goal) <= 140),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
