CREATE TABLE IF NOT EXISTS student_teacher_links (
  token_hash TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  school_key TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  verifier_id TEXT,
  subject TEXT,
  verification_hash TEXT,
  last_sent INTEGER,
  verification_expires INTEGER
);
CREATE INDEX IF NOT EXISTS student_teacher_links_student ON student_teacher_links(student_id, expires_at);
