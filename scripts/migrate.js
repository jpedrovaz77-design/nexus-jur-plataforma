// Aplica as migrações SQL em ordem. Uso: DATABASE_URL=... node scripts/migrate.js
const fs = require('fs');
const path = require('path');
const pg = require('pg');
try { require('./env').load(); } catch {}

(async () => {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error('Defina DATABASE_URL.'); process.exit(1); }
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const c = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } });
  await c.connect();
  await c.query('create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())');
  const done = new Set((await c.query('select version from schema_migrations')).rows.map(r => r.version));
  const dir = path.join(__dirname, '..', 'db', 'migrations');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    if (done.has(f)) continue;
    const sql = fs.readFileSync(path.join(dir, f), 'utf8').replace(/create table schema_migrations[^;]*;/i, '');
    process.stdout.write('aplicando ' + f + ' ... ');
    try {
      await c.query('begin'); await c.query(sql);
      await c.query('insert into schema_migrations(version) values($1)', [f]);
      await c.query('commit'); console.log('ok');
    } catch (e) { await c.query('rollback'); console.log('ERRO'); console.error(e.message); process.exit(1); }
  }
  console.log('migrações em dia.');
  await c.end();
})();
