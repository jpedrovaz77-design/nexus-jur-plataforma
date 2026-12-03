import { requireClient } from '@/lib/guard';
import { canUse } from '@/lib/plans';
import { q } from '@/lib/db';
import Locked from '@/components/Locked';
import { dt } from '@/lib/format';
export const metadata = { title: 'Histórico' };
export default async function Historico({ searchParams }) {
  const s = await requireClient();
  if (!canUse(s.plan, 'historico')) return <Locked moduleKey="historico" plan={s.plan} />;
  const page = Math.max(0, Number(searchParams.p) || 0);
  const rows = await q(`select a.action,a.scope,a.created_at,u.name from activity_logs a left join users u on u.id=a.user_id
    where a.org_id=$1 and a.scope in ('app','auth','billing') and a.action not in ('login falhou','pedido de redefinição') order by a.created_at desc limit 51 offset $2`, [s.org_id, page * 50]);
  return (
    <>
      <div className="page-h"><div><h1>Histórico</h1><p className="muted small" style={{ margin: 0 }}>Tudo o que acontece no escritório fica registrado aqui.</p></div></div>
      <div className="card">
        {rows.length ? <div className="tablewrap"><table><thead><tr><th>Quando</th><th>Quem</th><th>O quê</th></tr></thead><tbody>
          {rows.slice(0, 50).map((r, i) => <tr key={i}><td className="small" style={{ whiteSpace: 'nowrap' }}>{dt(r.created_at)}</td><td>{r.name || 'Sistema'}</td><td>{r.action}{r.scope !== 'app' && <span className="badge gray" style={{ marginLeft: 6 }}>{r.scope === 'auth' ? 'acesso' : 'pagamento'}</span>}</td></tr>)}
        </tbody></table></div> : <div className="empty">Nada registrado ainda.</div>}
        <div className="row between" style={{ marginTop: 12 }}>{page > 0 ? <a className="btn sec sm" href={'?p=' + (page - 1)}>← Mais recentes</a> : <span />}{rows.length > 50 && <a className="btn sec sm" href={'?p=' + (page + 1)}>Mais antigos →</a>}</div>
      </div>
    </>
  );
}
