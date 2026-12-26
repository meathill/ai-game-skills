import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const currentDir = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = resolve(currentDir, '../migrations');
const MIGRATION_SQL_LIST = readdirSync(MIGRATIONS_DIR)
  .filter((name) => name.endsWith('.sql'))
  .sort()
  .map((name) => readFileSync(resolve(MIGRATIONS_DIR, name), 'utf8'));

class BoundStatement {
  readonly db: DatabaseSync;
  readonly sql: string;
  readonly boundValues: SQLInputValue[];

  constructor(db: DatabaseSync, sql: string, boundValues: SQLInputValue[] = []) {
    this.db = db;
    this.sql = sql;
    this.boundValues = boundValues;
  }

  bind(...values: unknown[]): D1PreparedStatement {
    const normalized = values.map((v) => (v === undefined ? null : (v as SQLInputValue)));
    return new BoundStatement(this.db, this.sql, normalized) as unknown as D1PreparedStatement;
  }

  async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
    const stmt = this.db.prepare(this.sql);
    const row = stmt.get(...this.boundValues) as Record<string, unknown> | undefined;
    if (!row) {
      return null;
    }
    if (colName) {
      return (row[colName] as T) ?? null;
    }
    return row as T;
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const stmt = this.db.prepare(this.sql);
    const results = stmt.all(...this.boundValues) as T[];
    return {
      results,
      success: true,
      meta: {
        duration: 0,
        changes: 0,
        last_row_id: 0,
        changed_db: false,
        size_after: 0,
        rows_read: results.length,
        rows_written: 0,
      },
    };
  }

  async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    return this.runSync<T>();
  }
  runSync<T>(): D1Result<T> {
    const stmt = this.db.prepare(this.sql);
    const info = stmt.run(...this.boundValues);
    return {
      results: [],
      success: true,
      meta: {
        duration: 0,
        changes: Number(info.changes),
        last_row_id: Number(info.lastInsertRowid),
        changed_db: Number(info.changes) > 0,
        size_after: 0,
        rows_read: 0,
        rows_written: Number(info.changes),
      },
    };
  }

  async raw<T = unknown[]>(): Promise<T[]> {
    const allRows = await this.all<Record<string, unknown>>();
    return allRows.results.map((r) => Object.values(r)) as T[];
  }
}

export function createInMemoryD1(count = MIGRATION_SQL_LIST.length): D1Database {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  for (const sql of MIGRATION_SQL_LIST.slice(0, count)) {
    sqlite.exec(sql);
  }

  const adapter = {
    prepare(query: string): D1PreparedStatement {
      return new BoundStatement(sqlite, query) as unknown as D1PreparedStatement;
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      sqlite.exec('BEGIN IMMEDIATE TRANSACTION;');
      try {
        const outputs: D1Result<T>[] = [];
        for (const stmt of statements) {
          outputs.push((stmt as unknown as BoundStatement).runSync() as D1Result<T>);
        }
        sqlite.exec('COMMIT;');
        return outputs;
      } catch (err) {
        sqlite.exec('ROLLBACK;');
        throw err;
      }
    },
    async exec(query: string): Promise<D1ExecResult> {
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
    withSession(): D1DatabaseSession {
      return adapter as unknown as D1DatabaseSession;
    },
  };

  return adapter as unknown as D1Database;
}
