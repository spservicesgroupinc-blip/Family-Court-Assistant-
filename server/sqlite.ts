import type { Sql } from './store';

/** The local database. Loaded on demand because online builds never need it. */
export async function sqlite(location: string) {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(location);
  const sql: Sql = async (text, params = []) => {
    const values: (string | number | null)[] = [];
    const statement = text.replace(/\$(\d+)/g, (_, n) => {
      values.push(params[Number(n) - 1]);
      return '?';
    });
    return db.prepare(statement).all(...values);
  };
  return { sql, close: () => db.close() };
}
