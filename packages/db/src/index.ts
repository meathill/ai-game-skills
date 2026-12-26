import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema/index.ts';

export function createDb(d1: D1Database) {
  return drizzle(d1, { schema });
}

export * from './community.ts';
export * from './ledger.ts';
export * from './repository.ts';
export * from './schema/index.ts';
export * from './seed/index.ts';
