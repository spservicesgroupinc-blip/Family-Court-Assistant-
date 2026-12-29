/** Runs one statement with $1-style parameters and returns its rows. SQLite locally, Postgres online. */
export type Sql = (text: string, params?: (string | number | null)[]) => Promise<any[]>;
export type Store = ReturnType<typeof createStore>;

const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS accounts (name TEXT PRIMARY KEY, salt TEXT, hash TEXT)',
  'CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, owner TEXT, guest TEXT, code TEXT UNIQUE, data TEXT, revision INTEGER)',
  'CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, name TEXT, expires BIGINT)',
  'CREATE TABLE IF NOT EXISTS limits (id TEXT PRIMARY KEY, uses INTEGER, expires BIGINT)',
];

export function createStore(run: Sql) {
  let ready: Promise<void> | undefined;
  const prepare = async () => {
    for (const statement of SCHEMA) {
      // Two cold starts can create the same table at once; the second attempt then finds it.
      await run(statement).catch(() => run(statement));
    }
  };
  const sql: Sql = async (text, params = []) => {
    ready ??= prepare().catch((error) => {
      ready = undefined;
      throw error;
    });
    await ready;
    return run(text, params);
  };
  return {
    sql,
    /** Counts one use of `id` and reports whether it is still within `max` for the time window. */
    async allow(id: string, max: number, windowMs: number) {
      const now = Date.now();
      const [row] = await sql(
        `INSERT INTO limits (id, uses, expires) VALUES ($1, 1, $2)
         ON CONFLICT (id) DO UPDATE SET
           uses = CASE WHEN limits.expires <= $3 THEN 1 ELSE limits.uses + 1 END,
           expires = CASE WHEN limits.expires <= $3 THEN $2 ELSE limits.expires END
         RETURNING uses`,
        [id, now + windowMs, now],
      );
      return Number(row.uses) <= max;
    },
    release: (id: string) => sql('DELETE FROM limits WHERE id = $1', [id]),
    async prune() {
      const now = Date.now();
      await sql('DELETE FROM sessions WHERE expires <= $1', [now]);
      await sql('DELETE FROM limits WHERE expires <= $1', [now]);
    },
  };
}
