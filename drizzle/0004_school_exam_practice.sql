CREATE TABLE IF NOT EXISTS school_practice_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  board TEXT NOT NULL,
  subject TEXT NOT NULL,
  score INTEGER NOT NULL,
  correct_count INTEGER NOT NULL,
  question_count INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS school_practice_user_idx ON school_practice_attempts(user_id,id DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS school_essay_drafts (
  user_id TEXT NOT NULL,
  board TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(user_id,board,subject)
);
