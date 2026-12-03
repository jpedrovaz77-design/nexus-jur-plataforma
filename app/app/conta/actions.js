'use server';
import { z } from 'zod';
import { q, one } from '@/lib/db';
import { password } from '@/lib/validate';
import { safe, form } from '@/lib/action';
import { UserError } from '@/lib/guard';
import { getSession, checkPassword, hashPassword, sha256, COOKIE } from '@/lib/auth';
import { cookies } from 'next/headers';
import { activity } from '@/lib/log';

async function me() { const s = await getSession(); if (!s) throw new UserError('Sua sessão expirou. Entre novamente.'); return s; }
export const updateProfile = safe('account.profile', async (fd) => {
  const s = await me();
  const d = z.object({ name: z.string().trim().min(2, 'Nome muito curto.').max(120), title: z.string().trim().max(80).optional() }).parse(form(fd));
  await q('update users set name=$2, title=coalesce(nullif($3,\'\'), title) where id=$1', [s.id, d.name, d.title || '']);
  return { msg: 'Dados atualizados.' };
});
export const changePassword = safe('account.password', async (fd) => {
  const s = await me();
  const d = z.object({ current: z.string().min(1, 'Informe a senha atual.'), password }).parse(form(fd));
  const u = await one('select password_hash from users where id=$1', [s.id]);
  if (!(await checkPassword(d.current, u.password_hash))) throw new UserError('Senha atual incorreta.');
  await q('update users set password_hash=$2 where id=$1', [s.id, await hashPassword(d.password)]);
  const cur = sha256(cookies().get(COOKIE)?.value || '');
  await q('delete from sessions where user_id=$1 and token_hash<>$2', [s.id, cur]); // encerra as outras sessões
  await activity({ orgId: s.org_id, userId: s.id, scope: 'auth', action: 'alterou a senha' });
  return { msg: 'Senha alterada. As sessões em outros aparelhos foram encerradas.' };
});
export const logoutOthers = safe('account.sessions', async () => {
  const s = await me();
  const cur = sha256(cookies().get(COOKIE)?.value || '');
  await q('delete from sessions where user_id=$1 and token_hash<>$2', [s.id, cur]);
  return { msg: 'Outras sessões encerradas.' };
});
