import { requireAdmin } from '@/lib/guard';
import { q } from '@/lib/db';
import { dt } from '@/lib/format';
export const metadata = { title: 'Logs' };
export default async function Logs({ searchParams }) {
  await requireAdmin();
  const tab = ['erros', 'admin', 'acessos', 'pagamentos', 'webhooks'].includes(searchParams.t) ? searchParams.t : 'erros';
  let rows = [];
  if (tab === 'erros') rows = await q('select created_at, source as a, message as b from error_logs order by created_at desc limit 200');
  else if (tab === 'webhooks') rows = await q("select received_at as created_at, type as a, case when error is not null then 'ERRO: '||error when processed_at is null then 'não processado' else 'processado' end as b from webhook_events order by received_at desc limit 200");
  else {
    const scope = { admin: 'admin', acessos: 'auth', pagamentos: 'billing' }[tab];
    rows = await q(`select a.created_at, coalesce(u.email,'—') as a, a.action || coalesce(' · '||o.name,'') || coalesce(' · IP '||a.ip,'') as b
      from activity_logs a left join users u on u.id=a.user_id left join organizations o on o.id=a.org_id where a.scope=$1 or ($1='admin' and a.scope='system') order by a.created_at desc limit 200`, [scope]);
  }
  return (
    <>
      <div className="page-h"><h1>Logs e auditoria</h1>
        <div className="row">{[['erros', 'Erros'], ['admin', 'Ações administrativas'], ['acessos', 'Acessos'], ['pagamentos', 'Pagamentos'], ['webhooks', 'Webhooks']].map(([v, l]) => <a key={v} className={'btn sm ' + (tab === v ? '' : 'sec')} href={'?t=' + v}>{l}</a>)}</div></div>
      <div className="card"><div className="tablewrap"><table><thead><tr><th>Quando</th><th>{tab === 'erros' ? 'Origem' : tab === 'webhooks' ? 'Evento' : 'Usuário'}</th><th>Detalhe</th></tr></thead><tbody>
        {rows.map((r, i) => <tr key={i}><td className="small" style={{ whiteSpace: 'nowrap' }}>{dt(r.created_at)}</td><td className="small">{r.a}</td><td className="small" style={{ wordBreak: 'break-word' }}>{r.b}</td></tr>)}
        {!rows.length && <tr><td colSpan={3} className="empty">Nada registrado.</td></tr>}
      </tbody></table></div></div>
    </>
  );
}
