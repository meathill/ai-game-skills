import { seedDatabase } from '@aigameskills/db';

const migrations = import.meta.glob('../../../../packages/db/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const initialized = new WeakMap<D1Database, Promise<void>>();
export function ensureDatabaseBootstrapped(db: D1Database) {
  const pending = initialized.get(db);
  if (pending) return pending;
  const next = initialize(db).catch((err) => {
    initialized.delete(db);
    throw err;
  });
  initialized.set(db, next);
  return next;
}
async function initialize(db: D1Database) {
  const tables = await db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('skills','community_assertions')",
    )
    .all<{ name: string }>();
  const names = tables.results.map((t) => t.name);
  if (!names.includes('community_assertions')) {
    const fields = names.includes('skills')
      ? (await db.prepare('PRAGMA table_info(skills)').all<{ name: string }>()).results.map(
          (r) => r.name,
        )
      : [];
    const sql = Object.entries(migrations)
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([, s]) =>
        s
          .replace(/^--.*$/gm, '')
          .split(';')
          .map((v) => v.trim())
          .filter(Boolean),
      );
    const missing = sql.filter(
      (s) => !fields.includes(s.match(/^ALTER TABLE skills ADD COLUMN (\w+)/i)?.[1] ?? ''),
    );
    try {
      await db.batch(missing.map((s) => db.prepare(s)));
    } catch (error) {
      // 另一实例可能已完成相同的初始化。
      if (
        !(await db.prepare("SELECT 1 FROM sqlite_master WHERE name='community_assertions'").first())
      )
        throw error;
    }
  }
  if (!(await db.prepare('SELECT 1 FROM skills LIMIT 1').first())) await seedDatabase(db);
}
