-- Upstream GitHub skill sync tracking metadata
ALTER TABLE skills ADD COLUMN upstream_commit TEXT;
ALTER TABLE skills ADD COLUMN upstream_branch TEXT;
ALTER TABLE skills ADD COLUMN upstream_pr_url TEXT;
ALTER TABLE skills ADD COLUMN upstream_synced_at INTEGER;
