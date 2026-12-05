CREATE TABLE IF NOT EXISTS jamb_candidate_guide (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  title TEXT NOT NULL,
  video_id TEXT NOT NULL,
  checklist TEXT NOT NULL
);
