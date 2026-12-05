CREATE TABLE IF NOT EXISTS login_appearance (
  id INTEGER PRIMARY KEY CHECK(id=1),
  design TEXT NOT NULL CHECK(design IN ('classic','split','blue')),
  welcome TEXT NOT NULL
);
