-- 表由迁移维护。已发布的 Skill 保持 published，提示单独记录。
CREATE TABLE IF NOT EXISTS skill_deprecations (
 skill_id TEXT PRIMARY KEY REFERENCES skills(id)
);
CREATE TABLE IF NOT EXISTS community_requests (
 id TEXT PRIMARY KEY, skill_id TEXT NOT NULL REFERENCES skills(id), owner TEXT NOT NULL REFERENCES users(id),
 title TEXT NOT NULL, description TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>=0),
 state TEXT NOT NULL DEFAULT 'open' CHECK(state IN ('open','resolved','claimed','review','revision','review2','dispute','paid','refunded','cancelled')),
 claimant TEXT REFERENCES users(id), claim_id TEXT, deadline INTEGER, version INTEGER NOT NULL DEFAULT 0,
 created INTEGER NOT NULL, updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS requests_skill ON community_requests(skill_id,state,created);
CREATE INDEX IF NOT EXISTS requests_due ON community_requests(deadline);
CREATE TABLE IF NOT EXISTS community_participants (
 request_id TEXT NOT NULL REFERENCES community_requests(id), user_id TEXT NOT NULL REFERENCES users(id),
 PRIMARY KEY(request_id,user_id)
);
CREATE TABLE IF NOT EXISTS community_events (
 id TEXT PRIMARY KEY, request_id TEXT NOT NULL REFERENCES community_requests(id), version INTEGER NOT NULL,
 action TEXT NOT NULL, actor TEXT NOT NULL, reason TEXT NOT NULL, created INTEGER NOT NULL,
 UNIQUE(request_id,version)
);
CREATE TABLE IF NOT EXISTS bounty_holds (
 request_id TEXT PRIMARY KEY REFERENCES community_requests(id), amount INTEGER NOT NULL CHECK(amount>0),
 state TEXT NOT NULL DEFAULT 'held' CHECK(state IN ('held','paid','returned')), recipient TEXT REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS community_works (
 id TEXT PRIMARY KEY, skill_id TEXT NOT NULL REFERENCES skills(id), skill_version TEXT NOT NULL,
 author TEXT NOT NULL REFERENCES users(id), request_id TEXT REFERENCES community_requests(id), claim_id TEXT,
 round INTEGER, title TEXT NOT NULL, description TEXT NOT NULL, tools TEXT NOT NULL, model TEXT NOT NULL,
 link TEXT NOT NULL, license TEXT NOT NULL, gallery INTEGER NOT NULL DEFAULT 0, downloads INTEGER NOT NULL DEFAULT 0,
 revision INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, submitted INTEGER,
 CHECK (gallery BETWEEN 0 AND 3 AND downloads BETWEEN 0 AND 3)
);
CREATE UNIQUE INDEX IF NOT EXISTS delivery_round ON community_works(claim_id,round) WHERE submitted IS NOT NULL;
CREATE INDEX IF NOT EXISTS works_skill ON community_works(skill_id,submitted);
CREATE INDEX IF NOT EXISTS works_request ON community_works(request_id,submitted);
CREATE INDEX IF NOT EXISTS works_creator ON community_works(author,created);
CREATE TABLE IF NOT EXISTS community_tools (
 work_id TEXT NOT NULL REFERENCES community_works(id) ON DELETE CASCADE, tag TEXT NOT NULL, PRIMARY KEY(work_id,tag)
);
CREATE INDEX IF NOT EXISTS work_tags ON community_tools(tag);
CREATE TABLE IF NOT EXISTS community_assets (
 id TEXT PRIMARY KEY, work_id TEXT NOT NULL REFERENCES community_works(id) ON DELETE CASCADE,
 role TEXT NOT NULL CHECK(role IN ('preview','original')), name TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS work_files ON community_assets(work_id);
CREATE TABLE IF NOT EXISTS community_likes (
 work_id TEXT NOT NULL REFERENCES community_works(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id),
 PRIMARY KEY(work_id,user_id)
);
CREATE TABLE IF NOT EXISTS community_notices (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), request_id TEXT NOT NULL REFERENCES community_requests(id),
 action TEXT NOT NULL, version INTEGER NOT NULL, created INTEGER NOT NULL, seen INTEGER, sent INTEGER, retry INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0, UNIQUE(user_id,request_id,action,version)
);
CREATE INDEX IF NOT EXISTS notices_due ON community_notices(sent,retry);
CREATE INDEX IF NOT EXISTS notices_user ON community_notices(user_id,created);
CREATE TABLE IF NOT EXISTS community_grants (
 digest TEXT PRIMARY KEY, work_id TEXT NOT NULL REFERENCES community_works(id) ON DELETE CASCADE, expires INTEGER NOT NULL
);
-- 批处理中前一步的条件更新没有命中时触发约束，整体回滚，表内不留记录。
CREATE TABLE IF NOT EXISTS community_assertions (matched INTEGER NOT NULL CONSTRAINT community_conflict CHECK(matched=1));
