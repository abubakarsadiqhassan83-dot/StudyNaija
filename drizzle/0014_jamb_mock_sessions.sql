CREATE INDEX IF NOT EXISTS practice_question_selection ON owner_practice_questions(board,subject,archived_at,id);
CREATE TABLE IF NOT EXISTS jamb_mock_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  exam_year INTEGER NOT NULL,
  subjects_json TEXT NOT NULL,
  questions_json TEXT NOT NULL
);
ALTER TABLE jamb_mock_attempts ADD COLUMN session_id TEXT;
ALTER TABLE jamb_mock_attempts ADD COLUMN session_result TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS jamb_mock_session_attempt ON jamb_mock_attempts(session_id);
