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
  const ready = "SELECT 1 FROM sqlite_master WHERE type='index' AND name='requests_claimant'";
  if (!(await db.prepare(ready).first())) {
    const fields = await db
      .prepare(
        "SELECT m.name||'.'||p.name col FROM sqlite_master m JOIN pragma_table_info(m.name) p WHERE m.type='table' AND m.name IN ('skills','community_requests')",
      )
      .all<{ col: string }>();
    const columns = new Set(fields.results.map((r) => r.col));
    const sql = Object.entries(migrations)
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([, s]) =>
        s
          .replace(/^--.*$/gm, '')
          .split(';')
          .map((v) => v.trim())
          .filter(Boolean),
      );
    const missing = sql.filter((s) => {
      const match = s.match(/^ALTER TABLE (\w+) ADD COLUMN (\w+)/i);
      return !match || !columns.has(`${match[1]}.${match[2]}`);
    });
    try {
      await db.batch(missing.map((s) => db.prepare(s)));
    } catch (error) {
      // 另一实例可能已完成相同的初始化。
      if (!(await db.prepare(ready).first())) throw error;
    }
  }
  if (!(await db.prepare('SELECT 1 FROM skills LIMIT 1').first())) await seedDatabase(db);
}
