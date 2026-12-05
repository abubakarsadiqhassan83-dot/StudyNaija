CREATE TABLE IF NOT EXISTS teacher_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id TEXT NOT NULL REFERENCES student_profiles(user_id),
  teacher_name TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','Reviewed')),
  UNIQUE(student_id,teacher_name,subject)
);
