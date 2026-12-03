import { NextResponse } from 'next/server';
import { UserError } from './guard';
import { logError } from './log';
export const json = (data, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
// Bloqueia requisições de outros sites (CSRF) nas rotas que alteram dados.
export function sameOrigin(req) {
  const o = req.headers.get('origin');
  if (!o) return true;
  try { return new URL(o).host === (req.headers.get('x-forwarded-host') || req.headers.get('host')); } catch { return false; }
}
export function api(name, fn) {
  return async (req, ctx) => {
    try {
      if (req.method !== 'GET' && !sameOrigin(req)) return json({ error: 'Origem não permitida.' }, 403);
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof UserError) return json({ error: e.message }, 400);
      if (e && e.issues) return json({ error: e.issues[0]?.message || 'Dados inválidos.' }, 400);
      await logError('api:' + name, e);
      return json({ error: 'Erro interno. Tente novamente.' }, 500);
    }
  };
}
