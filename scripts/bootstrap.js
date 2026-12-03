// Inicialização via terminal: node scripts/bootstrap.js (lê DATABASE_URL, ADMIN_*, TEST_ENTERPRISE_* do ambiente ou .env.local)
const pg = require('pg');
require('./env').load();
const { runMigrations, bootstrap } = require('../lib/setup.cjs');
(async () => {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error('Defina DATABASE_URL.'); process.exit(1); }
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const c = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } });
  await c.connect();
  try {
    const m = await runMigrations(c);
    console.log('migrações aplicadas:', m.length ? m.join(', ') : 'nenhuma (em dia)');
    console.log(JSON.stringify(await bootstrap(c, process.env), null, 2));
  } catch (e) { console.error('ERRO:', e.message); process.exitCode = 1; }
  await c.end();
})();
