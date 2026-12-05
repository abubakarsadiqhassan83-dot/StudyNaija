CREATE TABLE IF NOT EXISTS student_profiles (
  user_id TEXT PRIMARY KEY NOT NULL,
  full_name TEXT NOT NULL,
  class_level TEXT NOT NULL,
  subjects_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS cbt_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  score INTEGER NOT NULL,
  correct_count INTEGER NOT NULL,
  question_count INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES student_profiles(user_id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS cbt_attempts_user_id_idx ON cbt_attempts(user_id, id DESC);
