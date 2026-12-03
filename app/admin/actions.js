'use server';
import { q, one, tx } from '@/lib/db';
import { uuid } from '@/lib/validate';
import { safe } from '@/lib/action';
import { actionAdmin, UserError } from '@/lib/guard';
import { activity } from '@/lib/log';
import { randomToken, sha256 } from '@/lib/auth';
import { appUrl } from '@/lib/mail';

export const adminToggleUser = safe('admin.toggle', async (fd) => {
  const a = await actionAdmin();
  const id = uuid.parse(fd.get('id'));
  const u = await one("update users set active = not active where id=$1 and role='client' returning name, active, org_id", [id]);
  if (!u) throw new UserError('Usuário não encontrado.');
  if (!u.active) await q('delete from sessions where user_id=$1', [id]);
  await activity({ userId: a.id, orgId: u.org_id, scope: 'admin', action: `${u.active ? 'reativou' : 'desativou'} o usuário ${u.name}`, details: { target: id } });
  return { msg: u.active ? 'Usuário reativado.' : 'Usuário desativado e desconectado.' };
});

export const adminResetLink = safe('admin.reset', async (fd) => {
  const a = await actionAdmin();
  const id = uuid.parse(fd.get('id'));
  const u = await one("select name, org_id from users where id=$1 and role='client' and active", [id]);
  if (!u) throw new UserError('Usuário não encontrado ou desativado.');
  const token = randomToken();
  await q("insert into password_resets(token_hash,user_id,expires_at) values($1,$2,now()+interval '24 hours')", [sha256(token), id]);
  await activity({ userId: a.id, orgId: u.org_id, scope: 'admin', action: `gerou link de redefinição de senha para ${u.name}`, details: { target: id } });
  return { msg: `Link de nova senha para ${u.name} (vale 24h, uso único). Envie por um canal seguro:`, link: `${appUrl()}/redefinir?token=${token}` };
});

// Contratos fechados fora do Stripe (ex.: Enterprise sob consulta). Fica registrado como 'internal' e auditado.
export const adminSetPlan = safe('admin.plan', async (fd) => {
  const a = await actionAdmin();
  const org = uuid.parse(fd.get('org'));
  const plan = String(fd.get('plan'));
  const o = await one('select name from organizations where id=$1', [org]);
  if (!o) throw new UserError('Cliente não encontrado.');
  if (plan === 'none') {
    const r = await q("update subscriptions set status='canceled', updated_at=now() where org_id=$1 and provider='internal' and status='active' returning id", [org]);
    if (!r.length) throw new UserError('Não há plano manual ativo (assinaturas do Stripe são canceladas pelo próprio Stripe).');
    await activity({ userId: a.id, orgId: org, scope: 'admin', action: `cancelou o plano manual de ${o.name}` });
    return { msg: 'Plano manual cancelado.' };
  }
  if (!['office', 'business', 'enterprise'].includes(plan)) throw new UserError('Plano inválido.');
  const stripeActive = await one("select 1 from subscriptions where org_id=$1 and provider='stripe' and status='active'", [org]);
  if (stripeActive) throw new UserError('Este cliente tem assinatura ativa no Stripe. Altere por lá para não cobrar em duplicidade.');
  await tx(async (x) => {
    await x.q("update subscriptions set status='canceled', updated_at=now() where org_id=$1 and provider='internal' and status='active'", [org]);
    await x.q("insert into subscriptions(org_id,plan_code,status,provider) values($1,$2,'active','internal')", [org, plan]);
  });
  await activity({ userId: a.id, orgId: org, scope: 'admin', action: `ativou manualmente o plano ${plan} para ${o.name}` });
  return { msg: 'Plano ativado manualmente.' };
});
