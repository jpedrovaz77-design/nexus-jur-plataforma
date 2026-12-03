import { q, one, tx } from './db';
import { activity } from './log';

const SUB_STATUS = { active: 'active', trialing: 'active', past_due: 'past_due', unpaid: 'past_due', canceled: 'canceled', incomplete_expired: 'canceled', incomplete: 'pending', paused: 'past_due' };
const ts = (s) => (s ? new Date(s * 1000) : null);
const idOf = (v) => (v && typeof v === 'object' ? v.id : v) || null;
const invoiceSub = (inv) => idOf(inv.subscription) || inv.parent?.subscription_details?.subscription || null;

// Ativa o plano: só é chamado a partir de eventos assinados pelo Stripe (nunca pela página de retorno).
async function approveCheckout(x, session) {
  const orderId = session.metadata?.order_id || session.client_reference_id;
  const order = orderId && await x.one('select * from orders where id=$1 for update', [orderId]);
  if (!order) throw new Error('pedido não encontrado para checkout ' + session.id);
  if (order.status === 'approved') return order;
  const amount = session.amount_total ?? order.amount_cents;
  await x.q("update orders set status='approved', amount_cents=$2, updated_at=now() where id=$1", [order.id, amount]);
  const subId = idOf(session.subscription);
  // um escritório tem uma assinatura ativa por vez
  await x.q("update subscriptions set status='canceled', updated_at=now() where org_id=$1 and status in ('active','pending','past_due') and coalesce(provider_subscription_id,'') <> coalesce($2,'')", [order.org_id, subId]);
  await x.q(`insert into subscriptions(org_id,plan_code,status,provider,provider_customer_id,provider_subscription_id)
             values($1,$2,'active','stripe',$3,$4)
             on conflict (provider_subscription_id) do update set status='active', plan_code=excluded.plan_code, updated_at=now()`,
    [order.org_id, order.plan_code, idOf(session.customer), subId]);
  const payId = idOf(session.invoice) || idOf(session.payment_intent) || session.id;
  await x.q(`insert into payments(order_id,org_id,provider_payment_id,amount_cents,status,method,raw) values($1,$2,$3,$4,'approved',$5,$6)
             on conflict (provider_payment_id) do update set status='approved', updated_at=now()`,
    [order.id, order.org_id, payId, amount, (session.payment_method_types || [])[0] || null, { checkout: session.id, invoice: idOf(session.invoice) }]);
  return order;
}

export async function handleStripeEvent(event) {
  const o = event.data.object;
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      if (o.mode !== 'subscription' && o.mode !== 'payment') return 'ignorado';
      if (o.payment_status !== 'paid' && o.payment_status !== 'no_payment_required') return 'aguardando pagamento (' + o.payment_status + ')';
      const order = await tx((x) => approveCheckout(x, o));
      await activity({ orgId: order.org_id, scope: 'billing', action: `pagamento confirmado pelo Stripe: plano ${order.plan_code} ativado` });
      return 'plano ativado';
    }
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired': {
      const st = event.type.endsWith('failed') ? 'failed' : 'canceled';
      const r = await one(`update orders set status=$2, updated_at=now() where id=$1 and status='pending' returning org_id`, [o.metadata?.order_id || o.client_reference_id, st]);
      if (r) await activity({ orgId: r.org_id, scope: 'billing', action: st === 'failed' ? 'pagamento recusado' : 'checkout expirado sem pagamento' });
      return st;
    }
    case 'invoice.paid': {
      const subId = invoiceSub(o);
      const sub = subId && await one('select * from subscriptions where provider_subscription_id=$1', [subId]);
      if (!sub) return 'assinatura ainda não registrada (será ativada pelo checkout)';
      const end = o.lines?.data?.[0]?.period?.end;
      await q("update subscriptions set status='active', current_period_end=coalesce($2, current_period_end), updated_at=now() where id=$1", [sub.id, ts(end)]);
      await q(`insert into payments(org_id,provider_payment_id,amount_cents,status,method,raw) values($1,$2,$3,'approved','invoice',$4)
               on conflict (provider_payment_id) do nothing`, [sub.org_id, o.id, o.amount_paid, { invoice: o.id, reason: o.billing_reason }]);
      // no 1º pagamento o id é o mesmo da fatura registrada pelo checkout: on conflict evita contar duas vezes
      return 'renovação registrada';
    }
    case 'invoice.payment_failed': {
      const sub = await one("update subscriptions set status='past_due', updated_at=now() where provider_subscription_id=$1 returning org_id", [invoiceSub(o)]);
      if (sub) {
        await q(`insert into payments(org_id,provider_payment_id,amount_cents,status,method,raw) values($1,$2,$3,'failed','invoice',$4)
                 on conflict (provider_payment_id) do update set status='failed', updated_at=now()`, [sub.org_id, o.id, o.amount_due, { invoice: o.id }]);
        await activity({ orgId: sub.org_id, scope: 'billing', action: 'cobrança recusada: assinatura com pagamento em atraso' });
      }
      return 'pagamento falhou';
    }
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const status = event.type.endsWith('deleted') ? 'canceled' : SUB_STATUS[o.status] || 'pending';
      const end = o.current_period_end || o.items?.data?.[0]?.current_period_end;
      const sub = await one('update subscriptions set status=$2, current_period_end=coalesce($3,current_period_end), updated_at=now() where provider_subscription_id=$1 returning org_id', [o.id, status, ts(end)]);
      if (sub && status !== 'active') await activity({ orgId: sub.org_id, scope: 'billing', action: `assinatura ${status === 'canceled' ? 'cancelada' : 'com status ' + status}` });
      return sub ? 'assinatura ' + status : 'assinatura desconhecida';
    }
    case 'charge.refunded': {
      const pi = idOf(o.payment_intent), inv = idOf(o.invoice);
      const full = o.amount_refunded >= o.amount;
      const p = await one(`update payments set status=$3, updated_at=now() where provider_payment_id = any($1::text[]) or raw->>'invoice' = $2 returning order_id, org_id`,
        [[pi, inv, o.id].filter(Boolean), inv, full ? 'refunded' : 'approved']);
      if (p && full && p.order_id) await q("update orders set status='refunded', updated_at=now() where id=$1", [p.order_id]);
      if (p) await activity({ orgId: p.org_id, scope: 'billing', action: full ? 'pagamento reembolsado' : 'reembolso parcial registrado' });
      return p ? 'reembolso registrado' : 'pagamento não encontrado';
    }
    default:
      return 'ignorado';
  }
}
