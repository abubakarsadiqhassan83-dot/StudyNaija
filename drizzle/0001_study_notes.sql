CREATE TABLE IF NOT EXISTS study_notes (
  user_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, topic_id)
);
