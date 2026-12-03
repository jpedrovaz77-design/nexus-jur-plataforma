import { requireClient } from '@/lib/guard';
import { q, one } from '@/lib/db';
import { PLAN_NAMES } from '@/lib/plans';
import { brl, dt, dday, STATUS_PT } from '@/lib/format';
import { stripeConfigured } from '@/lib/stripe';
import { Form, Submit, AutoRefresh } from '@/components/ui';
import { checkout, portal } from './actions';
export const metadata = { title: 'Assinatura' };
const DESC = {
  office: ['Até 5 usuários', 'Tarefas, calendário e prazos', 'Conversas internas', 'Histórico de atividades'],
  business: ['Até 15 usuários', 'Tudo do Office', 'Módulos de gestão (em desenvolvimento)'],
  enterprise: ['Usuários sob medida', 'Tudo do Business', 'Integrações e atendimento dedicado'],
};
export default async function Assinatura({ searchParams }) {
  const s = await requireClient();
  const [plans, sub, orders, retorno] = await Promise.all([
    q('select * from plans where active order by price_cents nulls last'),
    one('select * from subscriptions where org_id=$1 order by updated_at desc limit 1', [s.org_id]),
    q('select o.*, p.name plan_name from orders o join plans p on p.code=o.plan_code where o.org_id=$1 order by o.created_at desc limit 20', [s.org_id]),
    /^[0-9a-f-]{36}$/.test(searchParams.retorno || '') ? one('select status from orders where id=$1 and org_id=$2', [searchParams.retorno, s.org_id]) : null,
  ]);
  const owner = s.org_role === 'owner';
  const want = searchParams.plano;
  return (
    <>
      <div className="page-h"><div><h1>Assinatura</h1><p className="muted small" style={{ margin: 0 }}>{s.plan ? <>Plano atual: <b>{PLAN_NAMES[s.plan]}</b>{sub?.current_period_end && <> · renova em {dday(sub.current_period_end)}</>}</> : 'Nenhum plano ativo.'}</p></div>
        {owner && sub?.provider === 'stripe' && <Form action={portal} reset={false} refresh={false}><Submit className="btn sec" pendingText="Abrindo...">Gerenciar pagamento / cancelar</Submit></Form>}</div>
      {retorno && retorno.status === 'pending' && <div className="alert info"><AutoRefresh /><span className="spin" /> Recebemos seu retorno do pagamento. O plano é liberado <b>somente</b> quando o provedor confirmar a cobrança. Esta página se atualiza sozinha.</div>}
      {retorno && retorno.status === 'approved' && <div className="alert ok">Pagamento confirmado pelo provedor. Seu plano está ativo. <a href="/app">Ir para o painel</a></div>}
      {retorno && ['failed', 'canceled'].includes(retorno.status) && <div className="alert err">O pagamento não foi concluído ({STATUS_PT[retorno.status]}). Nenhum plano foi ativado.</div>}
      {searchParams.cancelado && <div className="alert warn">Pagamento cancelado. Nada foi cobrado.</div>}
      {sub?.status === 'past_due' && <div className="alert err">Há um pagamento em atraso. Atualize a forma de pagamento para não perder o acesso.</div>}
      {s.org_is_test && <div className="alert info">Conta de teste interna: plano Enterprise liberado sem cobrança e fora das métricas comerciais.</div>}
      {!stripeConfigured() && <div className="alert warn">Integração de pagamento não configurada nesta instalação. A contratação fica disponível assim que o Stripe for conectado.</div>}
      <div className="grid g3" style={{ marginBottom: 20 }}>
        {plans.map((p) => (
          <div key={p.code} className={'card plan' + (s.plan === p.code ? ' cur' : '')} style={want === p.code && s.plan !== p.code ? { boxShadow: '0 0 0 3px rgba(184,75,112,.35)' } : null}>
            {s.plan === p.code && <span className="badge ok">Plano atual</span>}
            <h2 style={{ marginTop: 8 }}>{p.name}</h2>
            <div className="price">{brl(p.price_cents)}{p.price_cents != null && <span className="small muted">/mês</span>}</div>
            <ul className="small" style={{ paddingLeft: 18 }}>{(DESC[p.code] || []).map((d) => <li key={d}>{d}</li>)}</ul>
            {s.plan !== p.code && (p.price_cents == null
              ? <a className="btn sec full" href="/#contato">Falar com vendas</a>
              : owner && !s.org_is_test ? <Form action={checkout} reset={false} refresh={false}><input type="hidden" name="plan" value={p.code} /><Submit className="btn full" pendingText="Abrindo pagamento...">{s.plan ? 'Mudar para este plano' : 'Contratar'}</Submit></Form> : null)}
          </div>
        ))}
      </div>
      <div className="card"><h2>Pedidos</h2>
        {orders.length ? <div className="tablewrap"><table><thead><tr><th>Data</th><th>Plano</th><th>Valor</th><th>Status</th></tr></thead><tbody>
          {orders.map((o) => <tr key={o.id}><td className="small">{dt(o.created_at)}</td><td>{o.plan_name}</td><td>{brl(o.amount_cents)}</td><td><span className={'badge ' + (o.status === 'approved' ? 'ok' : o.status === 'pending' ? 'warn' : 'gray')}>{STATUS_PT[o.status]}</span></td></tr>)}
        </tbody></table></div> : <div className="empty">Nenhum pedido ainda.</div>}
      </div>
    </>
  );
}
