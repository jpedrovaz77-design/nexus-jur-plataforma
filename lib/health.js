import { one } from './db';
import { stripeConfigured } from './stripe';
import { mailConfigured } from './mail';
export async function checkHealth() {
  const t = Date.now(); let db = { ok: false };
  try { await one('select 1'); db = { ok: true, ms: Date.now() - t }; } catch (e) { db = { ok: false, error: 'indisponível' }; }
  return {
    status: db.ok ? 'ok' : 'degradado', time: new Date().toISOString(), db,
    stripe: stripeConfigured(), webhook: !!process.env.STRIPE_WEBHOOK_SECRET, mail: mailConfigured(),
  };
}
