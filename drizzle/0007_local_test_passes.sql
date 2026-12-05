CREATE TABLE IF NOT EXISTS local_test_passes (
  student_id TEXT PRIMARY KEY NOT NULL REFERENCES student_profiles(user_id),
  issued_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER
);
