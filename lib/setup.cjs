// Inicialização segura do sistema: migrações + planos + conta administrativa + conta de teste Enterprise.
// As credenciais vêm SOMENTE de variáveis de ambiente. Nada é gravado em texto puro: senhas viram hash bcrypt.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const PLANS = [
  { code: 'office', name: 'Nexus Office', price_cents: 20000, max_users: 5, env: 'STRIPE_PRICE_OFFICE' },
  { code: 'business', name: 'Nexus Business', price_cents: 36990, max_users: 15, env: 'STRIPE_PRICE_BUSINESS' },
  { code: 'enterprise', name: 'Nexus Enterprise', price_cents: null, max_users: null, env: 'STRIPE_PRICE_ENTERPRISE' },
];
const FEATURES = {
  office: ['painel', 'tarefas', 'calendario', 'chat', 'historico', 'processos', 'biblioteca', 'ausencias', 'ia', 'equipe'],
  business: ['ponto', 'financeiro', 'portal', 'automacoes', 'relatorios'],
  enterprise: ['integracoes'],
};
const featuresOf = (code) => code === 'office' ? FEATURES.office : code === 'business' ? [...FEATURES.office, ...FEATURES.business] : [...FEATURES.office, ...FEATURES.business, ...FEATURES.enterprise];

function migrationsDir() {
  const c = [path.join(process.cwd(), 'db', 'migrations'), path.join(__dirname, '..', 'db', 'migrations')];
  return c.find((d) => fs.existsSync(d));
}

async function runMigrations(db) {
  await db.query('create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())');
  const done = new Set((await db.query('select version from schema_migrations')).rows.map((r) => r.version));
  const dir = migrationsDir();
  if (!dir) throw new Error('pasta db/migrations não encontrada');
  const applied = [];
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(f)) continue;
    const sql = fs.readFileSync(path.join(dir, f), 'utf8').replace(/create table schema_migrations[^;]*;/i, '');
    await db.query('begin');
    try {
      await db.query(sql);
      await db.query('insert into schema_migrations(version) values($1)', [f]);
      await db.query('commit');
      applied.push(f);
    } catch (e) { await db.query('rollback'); throw new Error(f + ': ' + e.message); }
  }
  return applied;
}

function strong(pw) {
  return typeof pw === 'string' && pw.length >= 10 && /[a-zA-Z]/.test(pw) && /[0-9]/.test(pw);
}

async function upsertUser(db, { email, password, name, role, orgId, orgRole, isTest, resetPassword }) {
  const found = (await db.query('select id from users where email=$1', [email])).rows[0];
  if (found) {
    if (resetPassword) await db.query('update users set password_hash=$2 where id=$1', [found.id, await bcrypt.hash(password, 12)]);
    return { id: found.id, created: false };
  }
  const hash = await bcrypt.hash(password, 12);
  const r = await db.query(
    'insert into users(org_id,email,name,password_hash,role,org_role,title,is_test) values($1,$2,$3,$4,$5,$6,$7,$8) returning id',
    [orgId, email, name, hash, role, orgRole, role === 'admin' ? 'Administrador Nexus' : 'Advogado(a) sócio(a)', !!isTest]
  );
  return { id: r.rows[0].id, created: true };
}

// env: objeto com as variáveis (process.env). Retorna um relatório SEM senhas.
async function bootstrap(db, env) {
  const report = { plans: [], admin: null, test: null, warnings: [] };
  for (const p of PLANS) {
    await db.query(
      `insert into plans(code,name,price_cents,max_users,features,stripe_price_id) values($1,$2,$3,$4,$5,$6)
       on conflict (code) do update set name=excluded.name, price_cents=excluded.price_cents, max_users=excluded.max_users,
         features=excluded.features, stripe_price_id=coalesce(excluded.stripe_price_id, plans.stripe_price_id)`,
      [p.code, p.name, p.price_cents, p.max_users, featuresOf(p.code), env[p.env] || null]
    );
    report.plans.push(p.code + (env[p.env] ? ' (Stripe ok)' : ''));
  }
  const reset = env.BOOTSTRAP_RESET_PASSWORDS === 'true';

  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    if (!strong(env.ADMIN_PASSWORD)) throw new Error('ADMIN_PASSWORD fraca: use 10+ caracteres com letras e números.');
    const u = await upsertUser(db, { email: env.ADMIN_EMAIL.trim().toLowerCase(), password: env.ADMIN_PASSWORD, name: env.ADMIN_NAME || 'Administrador', role: 'admin', orgId: null, orgRole: null, resetPassword: reset });
    report.admin = u.created ? 'criada' : (reset ? 'senha redefinida' : 'já existia');
    await db.query("insert into activity_logs(user_id,scope,action) values($1,'system',$2)", [u.id, 'bootstrap: conta administrativa ' + report.admin]);
  } else report.warnings.push('ADMIN_EMAIL/ADMIN_PASSWORD não definidos: nenhuma conta administrativa criada.');

  if (env.TEST_ENTERPRISE_EMAIL && env.TEST_ENTERPRISE_PASSWORD) {
    if (!strong(env.TEST_ENTERPRISE_PASSWORD)) throw new Error('TEST_ENTERPRISE_PASSWORD fraca: use 10+ caracteres com letras e números.');
    const email = env.TEST_ENTERPRISE_EMAIL.trim().toLowerCase();
    let orgId = (await db.query('select org_id from users where email=$1', [email])).rows[0]?.org_id;
    if (!orgId) orgId = (await db.query("insert into organizations(name,is_test) values('Escritório de teste (Enterprise)',true) returning id")).rows[0].id;
    const u = await upsertUser(db, { email, password: env.TEST_ENTERPRISE_PASSWORD, name: env.TEST_ENTERPRISE_NAME || 'Conta de teste', role: 'client', orgId, orgRole: 'owner', isTest: true, resetPassword: reset });
    const has = (await db.query("select 1 from subscriptions where org_id=$1 and status='active' and plan_code='enterprise'", [orgId])).rows[0];
    if (!has) await db.query("insert into subscriptions(org_id,plan_code,status,provider) values($1,'enterprise','active','internal')", [orgId]);
    report.test = u.created ? 'criada' : (reset ? 'senha redefinida' : 'já existia');
    await db.query("insert into activity_logs(org_id,user_id,scope,action) values($1,$2,'system',$3)", [orgId, u.id, 'bootstrap: conta de teste Enterprise ' + report.test]);
  } else report.warnings.push('TEST_ENTERPRISE_EMAIL/TEST_ENTERPRISE_PASSWORD não definidos: conta de teste não criada.');
  return report;
}

module.exports = { runMigrations, bootstrap, PLANS };
