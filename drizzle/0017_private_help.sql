CREATE TABLE IF NOT EXISTS help_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  student_id TEXT NOT NULL,
  email TEXT NOT NULL,
  relationship TEXT NOT NULL CHECK(relationship IN ('Parent','Guardian','Teacher')),
  title TEXT NOT NULL,
  question TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  closed_at INTEGER,
  verification_hash TEXT,
  verification_expires INTEGER,
  sent_at INTEGER,
  verified_at INTEGER,
  helper_id TEXT,
  reply TEXT
);
CREATE INDEX IF NOT EXISTS help_questions_student ON help_questions(student_id,id);
