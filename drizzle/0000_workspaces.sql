CREATE TABLE twiggy_workspaces (
  id TEXT PRIMARY KEY NOT NULL,
  body TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  expires INTEGER,
  grant_hash TEXT UNIQUE,
  grant_until INTEGER
);
--> statement-breakpoint
CREATE INDEX twiggy_guest_expiry ON twiggy_workspaces(expires);
