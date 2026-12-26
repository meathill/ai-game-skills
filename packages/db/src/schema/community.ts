import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { users } from './auth.ts';
import { skills } from './cms.ts';

const userRef = (column: string) => text(column).references(() => users.id);
const skillRef = () =>
  text('skill_id')
    .notNull()
    .references(() => skills.id);
const timestamp = () => integer('created').notNull();
export const skillDeprecations = sqliteTable('skill_deprecations', {
  skillId: skillRef().primaryKey(),
});
export const communityRequests = sqliteTable(
  'community_requests',
  {
    id: text('id').primaryKey(),
    skill_id: skillRef(),
    owner: userRef('owner').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    amount: integer('amount').notNull(),
    state: text('state', {
      enum: [
        'open',
        'resolved',
        'claimed',
        'review',
        'revision',
        'review2',
        'dispute',
        'paid',
        'refunded',
        'cancelled',
      ],
    })
      .notNull()
      .default('open'),
    delivery: text('delivery', { enum: ['auto', 'assets', 'code'] })
      .notNull()
      .default('auto'),
    claimant: userRef('claimant'),
    claim_id: text('claim_id'),
    deadline: integer('deadline'),
    version: integer('version').notNull().default(0),
    created: timestamp(),
    updated: integer('updated').notNull(),
  },
  (t) => [
    check('positive_amount', sql`${t.amount}>=0`),
    index('requests_skill').on(t.skill_id, t.state, t.created),
    index('requests_due').on(t.deadline),
    index('requests_owner').on(t.owner, t.updated),
    index('requests_claimant').on(t.claimant, t.updated),
  ],
);
const requestRef = () => text('request_id').references(() => communityRequests.id);
export const communityParticipants = sqliteTable(
  'community_participants',
  {
    request_id: requestRef().notNull(),
    user_id: userRef('user_id').notNull(),
  },
  (t) => [primaryKey({ columns: [t.request_id, t.user_id] })],
);
export const communityEvents = sqliteTable(
  'community_events',
  {
    id: text('id').primaryKey(),
    request_id: requestRef().notNull(),
    version: integer('version').notNull(),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    reason: text('reason').notNull(),
    created: timestamp(),
  },
  (t) => [uniqueIndex('event_version').on(t.request_id, t.version)],
);
export const bountyHolds = sqliteTable(
  'bounty_holds',
  {
    request_id: requestRef().primaryKey(),
    amount: integer('amount').notNull(),
    state: text('state', { enum: ['held', 'paid', 'returned'] })
      .notNull()
      .default('held'),
    recipient: userRef('recipient'),
  },
  (t) => [check('positive_hold', sql`${t.amount}>0`)],
);
export const communityWorks = sqliteTable(
  'community_works',
  {
    id: text('id').primaryKey(),
    skill_id: skillRef(),
    skill_version: text('skill_version').notNull(),
    author: userRef('author').notNull(),
    request_id: requestRef(),
    claim_id: text('claim_id'),
    round: integer('round'),
    title: text('title').notNull(),
    description: text('description').notNull(),
    tools: text('tools').notNull(),
    model: text('model').notNull(),
    link: text('link').notNull(),
    license: text('license').notNull(),
    gallery: integer('gallery').notNull().default(0),
    downloads: integer('downloads').notNull().default(0),
    revision: integer('revision').notNull().default(0),
    created: timestamp(),
    submitted: integer('submitted'),
  },
  (t) => [
    uniqueIndex('delivery_round').on(t.claim_id, t.round).where(sql`${t.submitted} IS NOT NULL`),
    index('works_skill').on(t.skill_id, t.submitted),
    index('works_request').on(t.request_id, t.submitted),
    index('works_creator').on(t.author, t.created),
  ],
);
const workRef = () =>
  text('work_id')
    .notNull()
    .references(() => communityWorks.id, { onDelete: 'cascade' });
export const communityAssets = sqliteTable(
  'community_assets',
  {
    id: text('id').primaryKey(),
    work_id: workRef(),
    role: text('role', { enum: ['preview', 'original'] }).notNull(),
    name: text('name').notNull(),
    mime: text('mime').notNull(),
    bytes: integer('bytes').notNull(),
  },
  (t) => [index('work_files').on(t.work_id)],
);
export const communityLikes = sqliteTable(
  'community_likes',
  { work_id: workRef(), user_id: userRef('user_id').notNull() },
  (t) => [primaryKey({ columns: [t.work_id, t.user_id] })],
);
export const communityTools = sqliteTable(
  'community_tools',
  { work_id: workRef(), tag: text('tag').notNull() },
  (t) => [primaryKey({ columns: [t.work_id, t.tag] }), index('work_tags').on(t.tag)],
);
export const communityGrants = sqliteTable('community_grants', {
  digest: text('digest').primaryKey(),
  work_id: workRef(),
  expires: integer('expires').notNull(),
});
export const communityNotices = sqliteTable(
  'community_notices',
  {
    id: text('id').primaryKey(),
    request_id: requestRef().notNull(),
    user_id: userRef('user_id').notNull(),
    action: text('action').notNull(),
    version: integer('version').notNull(),
    created: timestamp(),
    seen: integer('seen'),
    sent: integer('sent'),
    retry: integer('retry').notNull(),
    attempts: integer('attempts').notNull().default(0),
  },
  (t) => [
    uniqueIndex('notice_event').on(t.user_id, t.request_id, t.action, t.version),
    index('notices_due').on(t.sent, t.retry),
    index('notices_user').on(t.user_id, t.created),
  ],
);
