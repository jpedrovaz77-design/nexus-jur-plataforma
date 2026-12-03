// Testa o webhook do Stripe com eventos assinados (sem chamar a API do Stripe).
// Requer o servidor rodando com STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET definidos.
require('../scripts/env').load();
const Stripe = require('stripe'); const pg = require('pg');
const B = process.env.BASE || 'http://localhost:3000';
const secret = process.env.STRIPE_WEBHOOK_SECRET;
const st = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_x');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  ✓' : '  ✗', m); };
const send = async (event, sig) => {
  const payload = JSON.stringify(event);
  const header = sig || st.webhooks.generateTestHeaderString({ payload, secret });
  const r = await fetch(B + '/api/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': header, 'content-type': 'application/json' }, body: payload });
  return { status: r.status, body: await r.json() };
};
const ev = (type, object) => ({ id: 'evt_' + Math.random().toString(36).slice(2), type, data: { object }, created: Math.floor(Date.now() / 1000) });
(async () => {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL }); await db.connect();
  const s = Date.now().toString(36);
  const org = (await db.query("insert into organizations(name) values($1) returning id", ['Webhook ' + s])).rows[0].id;
  const order = (await db.query("insert into orders(org_id,plan_code,amount_cents,status,idempotency_key) values($1,'business',36990,'pending',$2) returning id", [org, 'k' + s])).rows[0].id;
  const session = { id: 'cs_test_' + s, object: 'checkout.session', mode: 'subscription', payment_status: 'paid', amount_total: 36990, customer: 'cus_' + s, subscription: 'sub_' + s, invoice: 'in_' + s, client_reference_id: order, metadata: { order_id: order, org_id: org, plan: 'business' }, payment_method_types: ['card'] };

  console.log('Webhook Stripe');
  const bad = await send(ev('checkout.session.completed', session), 't=1,v1=assinaturafalsa'); ok(bad.status === 400, 'assinatura falsa é rejeitada (400)');
  let sub = (await db.query("select status from subscriptions where org_id=$1", [org])).rows[0]; ok(!sub, 'nada é ativado com assinatura falsa');

  const unpaid = await send(ev('checkout.session.completed', { ...session, payment_status: 'unpaid' })); ok(unpaid.status === 200, 'checkout sem pagamento confirmado é aceito, mas...');
  sub = (await db.query("select status from subscriptions where org_id=$1", [org])).rows[0]; ok(!sub, '...não ativa o plano (aguarda confirmação)');

  const e1 = ev('checkout.session.completed', session);
  const r1 = await send(e1); ok(r1.status === 200 && r1.body.result === 'plano ativado', 'pagamento confirmado ativa o plano');
  sub = (await db.query("select status, plan_code from subscriptions where org_id=$1", [org])).rows[0]; ok(sub?.status === 'active' && sub.plan_code === 'business', 'assinatura Business ativa no banco');
  const o = (await db.query('select status from orders where id=$1', [order])).rows[0]; ok(o.status === 'approved', 'pedido aprovado');
  const r2 = await send(e1); ok(r2.body.duplicate === true, 'mesmo evento reenviado é ignorado (idempotência)');
  const pays = (await db.query('select count(*)::int n from payments where org_id=$1', [org])).rows[0].n; ok(pays === 1, 'pagamento registrado uma única vez');

  await send(ev('invoice.paid', { id: 'in_' + s, object: 'invoice', subscription: 'sub_' + s, amount_paid: 36990, billing_reason: 'subscription_create', lines: { data: [{ period: { end: Math.floor(Date.now() / 1000) + 30 * 86400 } }] } }));
  const pays2 = (await db.query('select count(*)::int n from payments where org_id=$1', [org])).rows[0].n; ok(pays2 === 1, 'fatura inicial não duplica o pagamento');
  await send(ev('invoice.paid', { id: 'in2_' + s, object: 'invoice', subscription: 'sub_' + s, amount_paid: 36990, billing_reason: 'subscription_cycle', lines: { data: [{ period: { end: Math.floor(Date.now() / 1000) + 60 * 86400 } }] } }));
  const pays3 = (await db.query('select count(*)::int n, sum(amount_cents)::int t from payments where org_id=$1', [org])).rows[0]; ok(pays3.n === 2 && pays3.t === 73980, 'renovação mensal registrada');

  await send(ev('invoice.payment_failed', { id: 'in3_' + s, object: 'invoice', subscription: 'sub_' + s, amount_due: 36990 }));
  sub = (await db.query("select status from subscriptions where org_id=$1", [org])).rows[0]; ok(sub.status === 'past_due', 'falha de cobrança marca pagamento em atraso');
  await send(ev('customer.subscription.updated', { id: 'sub_' + s, object: 'subscription', status: 'active' }));
  sub = (await db.query("select status from subscriptions where org_id=$1", [org])).rows[0]; ok(sub.status === 'active', 'regularização reativa a assinatura');

  await send(ev('charge.refunded', { id: 'ch_' + s, object: 'charge', amount: 36990, amount_refunded: 36990, invoice: 'in_' + s, payment_intent: null }));
  const pr = (await db.query("select status from payments where provider_payment_id=$1", ['in_' + s])).rows[0]; ok(pr.status === 'refunded', 'reembolso marca o pagamento');
  const or = (await db.query('select status from orders where id=$1', [order])).rows[0]; ok(or.status === 'refunded', 'reembolso marca o pedido');

  await send(ev('customer.subscription.deleted', { id: 'sub_' + s, object: 'subscription', status: 'canceled' }));
  sub = (await db.query("select status from subscriptions where org_id=$1", [org])).rows[0]; ok(sub.status === 'canceled', 'cancelamento remove o acesso ao plano');

  const order2 = (await db.query("insert into orders(org_id,plan_code,amount_cents,status,idempotency_key) values($1,'office',20000,'pending',$2) returning id", [org, 'k2' + s])).rows[0].id;
  await send(ev('checkout.session.expired', { ...session, id: 'cs2_' + s, metadata: { order_id: order2 }, client_reference_id: order2 }));
  ok((await db.query('select status from orders where id=$1', [order2])).rows[0].status === 'canceled', 'checkout expirado cancela o pedido');

  await db.query('delete from organizations where id=$1', [org]); await db.end();
  console.log(`\n${pass} passaram, ${fail} falharam`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
