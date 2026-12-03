import { stripe } from '@/lib/stripe';
import { q, one } from '@/lib/db';
import { handleStripeEvent } from '@/lib/billing';
import { logError } from '@/lib/log';
import { json } from '@/lib/http';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Notificações do Stripe. A assinatura do cabeçalho é conferida com STRIPE_WEBHOOK_SECRET;
// cada evento é processado uma única vez (tabela webhook_events).
export async function POST(req) {
  const st = stripe(); const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!st || !secret) return json({ error: 'webhook não configurado' }, 503);
  const raw = await req.text();
  let event;
  try { event = st.webhooks.constructEvent(raw, req.headers.get('stripe-signature') || '', secret); }
  catch (e) { await logError('stripe.webhook.signature', e); return json({ error: 'assinatura inválida' }, 400); }

  await q('insert into webhook_events(provider_event_id,provider,type) values($1,$2,$3) on conflict do nothing', [event.id, 'stripe', event.type]);
  const ev = await one('select processed_at from webhook_events where provider_event_id=$1', [event.id]);
  if (ev?.processed_at) return json({ received: true, duplicate: true });
  try {
    const result = await handleStripeEvent(event);
    await q('update webhook_events set processed_at=now(), error=null where provider_event_id=$1', [event.id]);
    return json({ received: true, result });
  } catch (e) {
    await q('update webhook_events set error=$2 where provider_event_id=$1', [event.id, String(e.message).slice(0, 1000)]);
    await logError('stripe.webhook', e, { event: event.id, type: event.type });
    return json({ error: 'falha ao processar; o Stripe vai tentar de novo' }, 500); // Stripe reenvia automaticamente
  }
}
