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
const fields = JSON.parse(local('PRAGMA table_info(skills)'))[0].results.map(
  (field: { name: string }) => field.name,
);
for (const file of readdirSync(dir)
  .filter((name) => name.endsWith('.sql'))
  .sort()) {
  const sql = readFileSync(new URL(file, dir), 'utf8').replace(
    /^ALTER TABLE skills ADD COLUMN (\w+).*$/gm,
    (line, key) => (fields.includes(key) ? '' : line),
  );
  if (sql.replace(/^--.*$/gm, '').trim()) local(sql.replace(/^--.*$/gm, '').trim());
  console.log('已核对', file);
}
