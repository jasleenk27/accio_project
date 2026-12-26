CREATE TABLE IF NOT EXISTS twiggy_browser_sessions (
  digest TEXT PRIMARY KEY NOT NULL,
  workspace TEXT NOT NULL REFERENCES twiggy_workspaces(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  authoritative INTEGER NOT NULL CHECK (authoritative IN (0,1)),
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS twiggy_browser_expiry ON twiggy_browser_sessions(expires);
