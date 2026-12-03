'use server';
import crypto from 'crypto';
import { pool } from '@/lib/db';
import { safe } from '@/lib/action';
import { UserError } from '@/lib/guard';
import { logError } from '@/lib/log';
import { clientIp } from '@/lib/auth';
import setupLib from '@/lib/setup.cjs';
const { runMigrations, bootstrap } = setupLib;

const fails = globalThis.__setupFails || (globalThis.__setupFails = new Map());
// Inicialização do sistema em produção: exige o SETUP_TOKEN definido nas variáveis de ambiente.
export const runSetup = safe('setup', async (fd) => {
  const expected = process.env.SETUP_TOKEN;
  if (!expected || expected.length < 24) throw new UserError('Inicialização desativada: defina SETUP_TOKEN (24+ caracteres) nas variáveis de ambiente.');
  const ip = clientIp(); const f = fails.get(ip) || 0;
  if (f >= 5) throw new UserError('Muitas tentativas. Aguarde e tente novamente mais tarde.');
  const given = String(fd.get('token') || '');
  const a = crypto.createHash('sha256').update(given).digest(), b = crypto.createHash('sha256').update(expected).digest();
  if (!crypto.timingSafeEqual(a, b)) { fails.set(ip, f + 1); throw new UserError('Código de inicialização incorreto.'); }
  const c = await pool().connect();
  try {
    const applied = await runMigrations(c);
    const report = await bootstrap(c, process.env);
    return { msg: 'Sistema inicializado.', report: { migracoes: applied, ...report } };
  } catch (e) { await logError('setup', e); throw new UserError('Falha na inicialização: ' + e.message); }
  finally { c.release(); }
});
