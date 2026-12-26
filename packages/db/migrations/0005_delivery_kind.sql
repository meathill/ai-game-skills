-- 区分同一 Skill 下代码和素材两类要求，旧任务依照原有 Skill 类型。
ALTER TABLE community_requests ADD COLUMN delivery TEXT NOT NULL DEFAULT 'auto' CHECK(delivery IN ('auto','code','assets'));
CREATE INDEX IF NOT EXISTS requests_owner ON community_requests(owner,updated);
CREATE INDEX IF NOT EXISTS requests_claimant ON community_requests(claimant,updated);
