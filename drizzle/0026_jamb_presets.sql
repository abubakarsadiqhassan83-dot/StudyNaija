CREATE TABLE IF NOT EXISTS jamb_presets (
  id INTEGER PRIMARY KEY CHECK(id=1),
  quick_minutes INTEGER NOT NULL,
  mock_minutes INTEGER NOT NULL,
  target INTEGER
);
ALTER TABLE jamb_mock_sessions ADD COLUMN practice_target INTEGER;
