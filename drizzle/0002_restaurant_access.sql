CREATE TABLE IF NOT EXISTS restaurant_access (
  id TEXT PRIMARY KEY NOT NULL,
  restaurant TEXT NOT NULL,
  member TEXT,
  label TEXT,
  invite TEXT UNIQUE,
  expires INTEGER,
  UNIQUE(restaurant, member)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS restaurant_members ON restaurant_access(member);
