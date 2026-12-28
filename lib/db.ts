import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { schema, authSchema, upgrades } from './schema.ts';

const ddl = schema + authSchema + upgrades;

export type Q = <T = any>(sql: string, params?: unknown[]) => Promise<T[]>;
type Db = { applied?: string; q: Q; tx: <T>(fn: (q: Q) => Promise<T>) => Promise<T> };

export const id = () => randomUUID().replaceAll('-', '');

async function connect(): Promise<Db> {
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg');
    pg.types.setTypeParser(20, Number); // bigint (kobo stays well inside safe integers)
    pg.types.setTypeParser(1700, Number); // numeric (sum of bigint)
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    return {
      q: async (s, p) => (await pool.query(s, p as any[])).rows,
      tx: async (fn) => {
        const c = await pool.connect();
        try {
          await c.query('begin');
          const out = await fn(async (s, p) => (await c.query(s, p as any[])).rows);
          await c.query('commit');
          return out;
        } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
      },
    };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = process.env.PGLITE_DIR ?? './.data';
  if (!dir.startsWith('memory://')) mkdirSync(dir, { recursive: true });
  const lite = new PGlite(dir, { parsers: { 20: Number, 1700: Number } });
  return {
    q: async (s, p) => (await lite.query(s, p as any[])).rows as any[],
    tx: (fn) => lite.transaction((t) => fn(async (s, p) => (await t.query(s, p as any[])).rows as any[])) as any,
  };
}

const g = globalThis as unknown as { _db?: Promise<Db> };
// One statement at a time through q(), so it also works on a connection kept alive across a hot reload.
const statements = ddl.replace(/--.*$/gm, '').split(';').map((x) => x.trim()).filter(Boolean);
async function db() {
  const d = await (g._db ??= connect().catch((e) => { g._db = undefined; throw e; }));
  if (d.applied !== ddl) {
    for (const statement of statements) await d.q(statement);
    d.applied = ddl;
  }
  return d;
}
export const q: Q = async (s, p) => (await db()).q(s, p);
export const tx = async <T>(fn: (q: Q) => Promise<T>) => (await db()).tx(fn);
