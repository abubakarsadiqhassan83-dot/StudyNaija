CREATE TABLE IF NOT EXISTS jamb_question_reports (
  session_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  subject TEXT NOT NULL,
  question TEXT NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (session_id, question_id)
);
CREATE INDEX IF NOT EXISTS jamb_question_reports_queue ON jamb_question_reports(resolved,question_id);
