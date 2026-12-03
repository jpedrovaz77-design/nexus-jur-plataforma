'use server';
import { q, one, tx } from '@/lib/db';
import { S, uuid } from '@/lib/validate';
import { safe, form } from '@/lib/action';
import { actionClient, UserError } from '@/lib/guard';
import { activity } from '@/lib/log';
import { hashPassword, randomToken, sha256 } from '@/lib/auth';
import { sendMail, mailLayout, appUrl } from '@/lib/mail';

async function owner() {
  const s = await actionClient('equipe');
  if (s.org_role !== 'owner') throw new UserError('Somente o responsável pelo escritório gerencia a equipe.');
  return s;
}
async function inviteLink(userId, days) {
  const token = randomToken();
  await q(`insert into password_resets(token_hash,user_id,expires_at) values($1,$2,now()+($3||' days')::interval)`, [sha256(token), userId, String(days)]);
  return `${appUrl()}/redefinir?token=${token}`;
}

export const addMember = safe('team.add', async (fd) => {
  const s = await owner();
  const d = S.member.parse(form(fd));
  const lim = await one(`select p.max_users, (select count(*) from users where org_id=$1 and active)::int used from plans p where p.code=$2`, [s.org_id, s.plan]);
  if (lim?.max_users && lim.used >= lim.max_users) throw new UserError(`Seu plano permite até ${lim.max_users} usuários ativos. Desative alguém ou mude de plano.`);
  if (await one('select 1 from users where email=$1', [d.email])) throw new UserError('Este e-mail já tem uma conta na Nexus Jur.');
  const unusable = await hashPassword(randomToken()); // senha aleatória desconhecida; a pessoa define a dela pelo convite
  const u = await tx((x) => x.one("insert into users(org_id,email,name,password_hash,role,org_role,title,is_test) values($1,$2,$3,$4,'client','member',$5,$6) returning id", [s.org_id, d.email, d.name, unusable, d.title, !!s.org_is_test]));
  const link = await inviteLink(u.id, 7);
  const m = await sendMail({ to: d.email, subject: `${s.name} convidou você para a Nexus Jur`, html: mailLayout('Você foi convidado(a)', `${s.name} adicionou você à equipe de ${s.org_name}. Crie sua senha para entrar. O convite vale 7 dias.`, 'Criar minha senha', link) });
  await activity({ orgId: s.org_id, userId: s.id, action: `adicionou ${d.name} à equipe` });
  return { msg: m.sent ? `Convite enviado por e-mail para ${d.email}.` : 'Pessoa adicionada. O envio de e-mail não está configurado: copie o link abaixo e envie para ela (vale 7 dias).', link };
});

export const toggleMember = safe('team.toggle', async (fd) => {
  const s = await owner();
  const id = uuid.parse(fd.get('id'));
  if (id === s.id) throw new UserError('Você não pode desativar o próprio acesso.');
  const u = await one('update users set active = not active where id=$1 and org_id=$2 returning name, active', [id, s.org_id]);
  if (!u) throw new UserError('Pessoa não encontrada.');
  if (!u.active) await q('delete from sessions where user_id=$1', [id]);
  else {
    const lim = await one(`select p.max_users, (select count(*) from users where org_id=$1 and active)::int used from plans p where p.code=$2`, [s.org_id, s.plan]);
    if (lim?.max_users && lim.used > lim.max_users) { await q('update users set active=false where id=$1', [id]); throw new UserError(`Limite de ${lim.max_users} usuários ativos do plano atingido.`); }
  }
  await activity({ orgId: s.org_id, userId: s.id, action: `${u.active ? 'reativou' : 'desativou'} o acesso de ${u.name}` });
  return { msg: u.active ? 'Acesso reativado.' : 'Acesso desativado e sessões encerradas.' };
});

export const memberLink = safe('team.link', async (fd) => {
  const s = await owner();
  const id = uuid.parse(fd.get('id'));
  const u = await one('select name from users where id=$1 and org_id=$2 and active', [id, s.org_id]);
  if (!u) throw new UserError('Pessoa não encontrada ou desativada.');
  const link = await inviteLink(id, 2);
  await activity({ orgId: s.org_id, userId: s.id, action: `gerou link de nova senha para ${u.name}` });
  return { msg: `Link para ${u.name} criar uma nova senha (vale 2 dias):`, link };
});
