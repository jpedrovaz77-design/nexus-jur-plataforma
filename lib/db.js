import pg from 'pg';

// Uma conexão compartilhada por instância do servidor (em serverless, o pool fica pequeno).
pg.types.setTypeParser(1082, (v) => v); // colunas date chegam como 'AAAA-MM-DD'
const g = globalThis;
function makePool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL não configurada');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  return new pg.Pool({
    connectionString: url,
    max: Number(process.env.DB_POOL_MAX || 5),
    ssl: local ? false : { rejectUnauthorized: false },
    idleTimeoutMillis: 10000,
  });
}
export function pool() {
  if (!g.__nexusPool) g.__nexusPool = makePool();
  return g.__nexusPool;
}
export async function q(text, params = []) {
  const r = await pool().query(text, params);
  return r.rows;
}
export async function one(text, params = []) {
  const r = await pool().query(text, params);
  return r.rows[0] || null;
}
export async function tx(fn) {
  const c = await pool().connect();
  try {
    await c.query('begin');
    const out = await fn({ q: async (t, p = []) => (await c.query(t, p)).rows, one: async (t, p = []) => (await c.query(t, p)).rows[0] || null });
    await c.query('commit');
    return out;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
