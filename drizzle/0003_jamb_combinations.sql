CREATE TABLE IF NOT EXISTS jamb_combinations (
  user_id TEXT NOT NULL,
  exam_year INTEGER NOT NULL,
  subjects_json TEXT NOT NULL,
  changes_used INTEGER NOT NULL DEFAULT 0 CHECK (changes_used IN (0,1)),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, exam_year)
);
