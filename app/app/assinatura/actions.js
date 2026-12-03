'use server';
import { redirect } from 'next/navigation';
import { q, one } from '@/lib/db';
import { safe } from '@/lib/action';
import { actionClient, UserError } from '@/lib/guard';
import { activity } from '@/lib/log';
import { stripe } from '@/lib/stripe';
import { appUrl } from '@/lib/mail';
import { randomToken } from '@/lib/auth';

export const checkout = safe('billing.checkout', async (fd) => {
  const s = await actionClient(null);
  if (s.org_role !== 'owner') throw new UserError('Somente o responsável pelo escritório pode contratar ou trocar o plano.');
  if (s.org_is_test) throw new UserError('A conta de teste interna não realiza compras.');
  const code = String(fd.get('plan'));
  const plan = await one('select * from plans where code=$1 and active', [code]);
  if (!plan || plan.price_cents == null) throw new UserError('Este plano é contratado sob consulta. Fale com a equipe comercial.');
  const st = stripe();
  if (!st || !plan.stripe_price_id) throw new UserError('Pagamentos ainda não foram configurados nesta instalação (chave do Stripe ou preço do plano ausente). Nenhuma cobrança foi feita.');
  if (s.plan === code) throw new UserError('Este já é o plano ativo do escritório.');
  const key = randomToken();
  const order = await one("insert into orders(org_id,user_id,plan_code,amount_cents,status,idempotency_key) values($1,$2,$3,$4,'pending',$5) returning id", [s.org_id, s.id, code, plan.price_cents, key]);
  const meta = { order_id: order.id, org_id: s.org_id, plan: code };
  const prev = await one("select provider_customer_id from subscriptions where org_id=$1 and provider_customer_id is not null order by updated_at desc limit 1", [s.org_id]);
  const session = await st.checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price: plan.stripe_price_id, quantity: 1 }],
    ...(prev ? { customer: prev.provider_customer_id } : { customer_email: s.email }),
    client_reference_id: order.id,
    metadata: meta,
    subscription_data: { metadata: meta },
    locale: 'pt-BR',
    success_url: `${appUrl()}/app/assinatura?retorno=${order.id}`,
    cancel_url: `${appUrl()}/app/assinatura?cancelado=1`,
  }, { idempotencyKey: key });
  await q('update orders set provider_checkout_id=$2, updated_at=now() where id=$1', [order.id, session.id]);
  await activity({ orgId: s.org_id, userId: s.id, scope: 'billing', action: `iniciou a contratação do plano ${plan.name}` });
  redirect(session.url);
});

export const portal = safe('billing.portal', async () => {
  const s = await actionClient(null);
  if (s.org_role !== 'owner') throw new UserError('Somente o responsável pelo escritório gerencia a assinatura.');
  const st = stripe();
  const sub = await one("select provider_customer_id from subscriptions where org_id=$1 and provider='stripe' and provider_customer_id is not null order by updated_at desc limit 1", [s.org_id]);
  if (!st || !sub) throw new UserError('Não há assinatura paga para gerenciar.');
  const p = await st.billingPortal.sessions.create({ customer: sub.provider_customer_id, return_url: `${appUrl()}/app/assinatura` });
  redirect(p.url);
});
