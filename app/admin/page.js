import { requireAdmin } from '@/lib/guard';
import { overview } from '@/lib/metrics';
import { brl, STATUS_PT } from '@/lib/format';
import { PLAN_NAMES } from '@/lib/plans';
import Bars from '@/components/Bars';
export const metadata = { title: 'Administração' };
export default async function Admin() {
  await requireAdmin();
  const { k, orders, plans, monthly, usage, fb } = await overview();
  const totalPlans = plans.reduce((a, p) => a + p.n, 0);
  const K = [['Clientes', k.clients], ['Clientes ativos', k.active_clients], ['Novos (30 dias)', k.new_clients], ['Usuários', k.users], ['Usuários ativos (7d)', k.active_users], ['Receita total', brl(Number(k.revenue))], ['Receita (30 dias)', brl(Number(k.revenue_30d))], ['MRR estimado', brl(Number(k.mrr))], ['Pagamentos em atraso', k.past_due], ['Satisfação', fb.n ? `${fb.avg} ★ (${fb.n})` : '—']];
  return (
    <>
      <div className="page-h"><div><h1>Visão geral</h1><p className="muted small" style={{ margin: 0 }}>Dados reais do banco. Contas de teste internas não entram nas métricas.</p></div></div>
      <div className="grid g4" style={{ marginBottom: 16 }}>{K.map(([l, v]) => <div key={l} className="card kpi"><div className="v" style={{ fontSize: '1.35rem' }}>{v}</div><div className="l">{l}</div></div>)}</div>
      <div className="grid g2">
        <div className="card"><h2>Receita por mês</h2><Bars data={monthly} />{Number(k.revenue) === 0 && <p className="small muted">Nenhum pagamento aprovado ainda.</p>}</div>
        <div className="card"><h2>Distribuição de planos ativos</h2>
          {totalPlans ? plans.map((p) => <div key={p.plan_code} style={{ marginBottom: 12 }}><div className="row between small"><span>{PLAN_NAMES[p.plan_code]}</span><b>{p.n}</b></div><div className="meter"><i style={{ width: (p.n / totalPlans) * 100 + '%' }} /></div></div>) : <div className="empty">Nenhuma assinatura ativa.</div>}
        </div>
        <div className="card"><h2>Pedidos por status</h2>
          {orders.length ? <table><tbody>{orders.map((o) => <tr key={o.status}><td>{STATUS_PT[o.status]}</td><td><b>{o.n}</b></td><td className="small muted">{brl(Number(o.total))}</td></tr>)}</tbody></table> : <div className="empty">Nenhum pedido.</div>}
          <a className="btn ghost sm" href="/admin/vendas">Ver transações →</a>
        </div>
        <div className="card"><h2>Uso da plataforma</h2>
          <table><tbody>
            <tr><td>Tarefas criadas (30 dias)</td><td><b>{usage.tasks}</b></td></tr>
            <tr><td>Compromissos criados (30 dias)</td><td><b>{usage.events}</b></td></tr>
            <tr><td>Mensagens enviadas (30 dias)</td><td><b>{usage.messages}</b></td></tr>
            <tr><td>Logins (7 dias)</td><td><b>{usage.logins_7d}</b></td></tr>
            <tr><td>Erros registrados (24h)</td><td><b style={{ color: usage.errors_24h ? 'var(--err)' : undefined }}>{usage.errors_24h}</b> <a className="small" href="/admin/logs">ver</a></td></tr>
          </tbody></table>
        </div>
      </div>
    </>
  );
}
