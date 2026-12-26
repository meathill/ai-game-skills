import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../packages/db/migrations/', import.meta.url);
function local(sql: string) {
  return execFileSync(
    'wrangler',
    ['d1', 'execute', 'aigameskills-db', '--local', '--json', '--command', sql],
    { encoding: 'utf8' },
  );
}
const fields = JSON.parse(
  local(
    "SELECT m.name||'.'||p.name col FROM sqlite_master m JOIN pragma_table_info(m.name) p WHERE m.type='table' AND m.name IN ('skills','community_requests')",
  ),
)[0].results.map((f: { col: string }) => f.col);
for (const file of readdirSync(dir)
  .filter((name) => name.endsWith('.sql'))
  .sort()) {
  const sql = readFileSync(new URL(file, dir), 'utf8').replace(
    /^ALTER TABLE (\w+) ADD COLUMN (\w+).*$/gm,
    (line, table, key) => (fields.includes(`${table}.${key}`) ? '' : line),
  );
  if (sql.replace(/^--.*$/gm, '').trim()) local(sql.replace(/^--.*$/gm, '').trim());
  console.log('已核对', file);
}
