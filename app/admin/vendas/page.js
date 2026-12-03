import { requireAdmin } from '@/lib/guard';
import { q } from '@/lib/db';
import { brl, dt, STATUS_PT } from '@/lib/format';
export const metadata = { title: 'Vendas' };
export default async function Vendas({ searchParams }) {
  await requireAdmin();
  const st = ['pending', 'approved', 'canceled', 'refunded', 'failed'].includes(searchParams.s) ? searchParams.s : '';
  const [orders, payments] = await Promise.all([
    q(`select o.*, g.name org, g.is_test, p.name plan_name, u.email from orders o join organizations g on g.id=o.org_id join plans p on p.code=o.plan_code left join users u on u.id=o.user_id
       where ($1='' or o.status=$1) order by o.created_at desc limit 200`, [st]),
    q(`select p.*, g.name org, g.is_test from payments p left join organizations g on g.id=p.org_id order by p.created_at desc limit 200`),
  ]);
  return (
    <>
      <div className="page-h"><h1>Vendas e pagamentos</h1>
        <div className="row">{[['', 'Todos'], ['pending', 'Pendentes'], ['approved', 'Aprovados'], ['canceled', 'Cancelados'], ['refunded', 'Reembolsados'], ['failed', 'Falharam']].map(([v, l]) => <a key={v} className={'btn sm ' + (st === v ? '' : 'sec')} href={v ? '?s=' + v : '?'}>{l}</a>)}</div></div>
      <div className="card" style={{ marginBottom: 16 }}><h2>Pedidos</h2><div className="tablewrap"><table><thead><tr><th>Data</th><th>Cliente</th><th>Plano</th><th>Valor</th><th>Status</th></tr></thead><tbody>
        {orders.map((o) => <tr key={o.id}><td className="small">{dt(o.created_at)}</td><td><a href={'/admin/clientes/' + o.org_id}>{o.org}</a>{o.is_test && <span className="badge gray"> teste</span>}<div className="tiny muted">{o.email}</div></td><td>{o.plan_name}</td><td>{brl(o.amount_cents)}</td><td><span className={'badge ' + (o.status === 'approved' ? 'ok' : o.status === 'pending' ? 'warn' : 'gray')}>{STATUS_PT[o.status]}</span></td></tr>)}
        {!orders.length && <tr><td colSpan={5} className="empty">Nenhum pedido.</td></tr>}
      </tbody></table></div></div>
      <div className="card"><h2>Transações confirmadas pelo provedor</h2><div className="tablewrap"><table><thead><tr><th>Data</th><th>Cliente</th><th>ID no provedor</th><th>Valor</th><th>Status</th></tr></thead><tbody>
        {payments.map((p) => <tr key={p.id}><td className="small">{dt(p.created_at)}</td><td>{p.org || '—'}</td><td className="tiny" style={{ fontFamily: 'monospace' }}>{p.provider_payment_id}</td><td>{brl(p.amount_cents)}</td><td><span className={'badge ' + (p.status === 'approved' ? 'ok' : 'gray')}>{STATUS_PT[p.status]}</span></td></tr>)}
        {!payments.length && <tr><td colSpan={5} className="empty">Nenhuma transação ainda.</td></tr>}
      </tbody></table></div></div>
    </>
  );
}
