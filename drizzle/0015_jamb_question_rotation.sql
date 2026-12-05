CREATE TABLE IF NOT EXISTS jamb_answered_questions (
  user_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  question_id TEXT NOT NULL,
  cycle INTEGER NOT NULL,
  PRIMARY KEY(user_id,subject,question_id)
);
CREATE INDEX IF NOT EXISTS jamb_answered_cycle ON jamb_answered_questions(user_id,subject,cycle);
INSERT INTO jamb_answered_questions(user_id,subject,question_id,cycle)
SELECT a.user_id,json_extract(q.value,'$.subject'),json_extract(q.value,'$.id'),0
FROM jamb_mock_attempts a, json_each(a.session_result,'$.review') q
WHERE a.session_result IS NOT NULL AND json_type(q.value,'$.yourAnswer')='integer'
ON CONFLICT(user_id,subject,question_id) DO NOTHING;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS record_jamb_answered_questions
AFTER INSERT ON jamb_mock_attempts WHEN NEW.session_result IS NOT NULL
BEGIN
  INSERT INTO jamb_answered_questions(user_id,subject,question_id,cycle)
  SELECT NEW.user_id,json_extract(q.value,'$.subject'),json_extract(q.value,'$.id'),COALESCE(json_extract(q.value,'$.cycle'),0)
  FROM json_each(NEW.session_result,'$.review') q
  WHERE json_type(q.value,'$.yourAnswer')='integer'
  ON CONFLICT(user_id,subject,question_id) DO UPDATE SET cycle=max(cycle,excluded.cycle);
END;
