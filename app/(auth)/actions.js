'use server';
import { redirect } from 'next/navigation';
import { one, q, tx } from '@/lib/db';
import { S } from '@/lib/validate';
import { safe, form } from '@/lib/action';
import { UserError } from '@/lib/guard';
import { activity } from '@/lib/log';
import { sendMail, mailLayout, appUrl } from '@/lib/mail';
import { checkPasswordOrDummy, createSession, destroySession, clientIp, loginBlocked, recordAttempt, hashPassword, randomToken, sha256, LIMITS } from '@/lib/auth';

const safeNext = (n) => (n && /^\/app(\/|$|\?)/.test(n) ? n : null);

export const login = safe('login', async (fd) => {
  const d = S.login.parse(form(fd));
  const ip = clientIp();
  if (await loginBlocked(d.email, ip)) throw new UserError(`Muitas tentativas sem sucesso. Aguarde ${LIMITS.windowMin} minutos e tente de novo, ou redefina sua senha.`);
  const u = await one('select id, password_hash, role, active, org_id from users where email=$1', [d.email]);
  const okPw = await checkPasswordOrDummy(d.password, u?.password_hash);
  if (!u || !okPw || !u.active) {
    await recordAttempt(d.email, ip, false);
    await activity({ orgId: u?.org_id, userId: u?.id, scope: 'auth', action: 'login falhou', ip });
    throw new UserError(u && okPw && !u.active ? 'Este acesso foi desativado pelo responsável do escritório.' : 'E-mail ou senha incorretos.');
  }
  await recordAttempt(d.email, ip, true);
  await q('update users set last_login_at=now() where id=$1', [u.id]);
  await createSession(u.id);
  await activity({ orgId: u.org_id, userId: u.id, scope: 'auth', action: 'login', ip });
  redirect(u.role === 'admin' ? '/admin' : safeNext(d.next) || '/app');
});

export const signup = safe('signup', async (fd) => {
  const d = S.signup.parse(form(fd));
  const exists = await one('select 1 from users where email=$1', [d.email]);
  if (exists) throw new UserError('Já existe uma conta com este e-mail. Entre ou recupere sua senha.');
  const hash = await hashPassword(d.password);
  const u = await tx(async (t) => {
    const org = await t.one('insert into organizations(name) values($1) returning id', [d.org]);
    return t.one("insert into users(org_id,email,name,password_hash,role,org_role,title) values($1,$2,$3,$4,'client','owner','Sócio(a) responsável') returning id, org_id", [org.id, d.email, d.name, hash]);
  });
  await createSession(u.id);
  await activity({ orgId: u.org_id, userId: u.id, scope: 'auth', action: 'cadastro do escritório', ip: clientIp() });
  const plano = ['office', 'business', 'enterprise'].includes(d.plano) ? d.plano : '';
  redirect('/app/assinatura' + (plano ? '?plano=' + plano : ''));
});

export const forgot = safe('forgot', async (fd) => {
  const d = S.forgot.parse(form(fd));
  const ip = clientIp();
  const recent = await one("select count(*)::int n from activity_logs where scope='auth' and action='pedido de redefinição' and ip=$1 and created_at > now()-interval '15 minutes'", [ip]);
  if (recent.n >= 5) throw new UserError('Muitos pedidos seguidos. Aguarde alguns minutos.');
  const u = await one('select id, org_id, name, active from users where email=$1', [d.email]);
  await activity({ orgId: u?.org_id, userId: u?.id, scope: 'auth', action: 'pedido de redefinição', ip });
  if (u && u.active) {
    const token = randomToken();
    await q("insert into password_resets(token_hash,user_id,expires_at) values($1,$2,now()+interval '1 hour')", [sha256(token), u.id]);
    const url = `${appUrl()}/redefinir?token=${token}`;
    await sendMail({ to: d.email, subject: 'Redefinir sua senha · Nexus Jur', html: mailLayout('Redefinir senha', `Olá, ${u.name}. Use o botão abaixo para criar uma nova senha. O link vale por 1 hora e só pode ser usado uma vez.`, 'Criar nova senha', url) });
  }
  // Mesma resposta exista ou não a conta (não revela quem é cliente)
  return { msg: 'Se houver uma conta com este e-mail, enviamos um link para criar uma nova senha. Confira também o spam.' };
});

export const resetPassword = safe('reset', async (fd) => {
  const d = S.reset.parse(form(fd));
  const r = await one('select user_id from password_resets where token_hash=$1 and used_at is null and expires_at > now()', [sha256(d.token)]);
  if (!r) throw new UserError('Este link expirou ou já foi usado. Peça um novo em "Esqueci minha senha".');
  const hash = await hashPassword(d.password);
  const u = await tx(async (t) => {
    await t.q('update password_resets set used_at=now() where token_hash=$1', [sha256(d.token)]);
    await t.q('delete from sessions where user_id=$1', [r.user_id]); // encerra sessões antigas
    return t.one('update users set password_hash=$2 where id=$1 returning id, org_id', [r.user_id, hash]);
  });
  await activity({ orgId: u.org_id, userId: u.id, scope: 'auth', action: 'senha redefinida', ip: clientIp() });
  redirect('/login?ok=senha');
});

export async function logout() {
  await destroySession();
  redirect('/login');
}
