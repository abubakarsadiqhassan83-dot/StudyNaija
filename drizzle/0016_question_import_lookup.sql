CREATE INDEX IF NOT EXISTS owner_question_import_lookup
ON owner_practice_questions(board, subject, lower(trim(question)));
