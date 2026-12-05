CREATE TABLE IF NOT EXISTS teacher_invitations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  teacher_name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL,
  accepted_by TEXT,
  accepted_at TEXT,
  revoked_at TEXT
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS teacher_invitations_owner_idx ON teacher_invitations(created_by, id DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS teacher_memberships (
  user_id TEXT PRIMARY KEY NOT NULL,
  invitation_id INTEGER NOT NULL UNIQUE,
  teacher_name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(invitation_id) REFERENCES teacher_invitations(id)
);
