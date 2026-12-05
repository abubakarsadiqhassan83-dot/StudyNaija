CREATE TABLE IF NOT EXISTS live_classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  teacher_id TEXT NOT NULL REFERENCES teacher_memberships(user_id),
  title TEXT NOT NULL,
  join_code TEXT NOT NULL UNIQUE,
  meeting_url TEXT NOT NULL,
  starts_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS live_class_members (
  class_id INTEGER NOT NULL REFERENCES live_classes(id),
  student_id TEXT NOT NULL,
  PRIMARY KEY (class_id,student_id)
);
CREATE INDEX IF NOT EXISTS live_class_members_student_idx ON live_class_members(student_id);
