CREATE TABLE IF NOT EXISTS practice_allowances (
  user_id TEXT NOT NULL,
  bucket TEXT NOT NULL,
  period TEXT NOT NULL,
  PRIMARY KEY(user_id,bucket,period)
);
