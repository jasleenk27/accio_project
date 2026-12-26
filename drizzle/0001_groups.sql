CREATE INDEX IF NOT EXISTS twiggy_group_lookup ON twiggy_workspaces(json_extract(body,'$.group.digest'));
