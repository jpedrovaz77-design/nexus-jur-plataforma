import { requireAdmin } from '@/lib/guard';
import { q } from '@/lib/db';
import { PLAN_NAMES } from '@/lib/plans';
import { dday, STATUS_PT } from '@/lib/format';
export const metadata = { title: 'Clientes' };
export default async function Clientes({ searchParams }) {
  await requireAdmin();
  const term = String(searchParams.q || '').trim().slice(0, 80);
  const rows = await q(`select o.id,o.name,o.is_test,o.created_at,
      (select count(*) from users u where u.org_id=o.id and u.active)::int users,
      (select email from users u where u.org_id=o.id and u.org_role='owner' order by created_at limit 1) owner_email,
      s.plan_code, s.status, s.provider
    from organizations o left join lateral (select plan_code,status,provider from subscriptions where org_id=o.id order by updated_at desc limit 1) s on true
    where ($1 = '' or o.name ilike '%'||$1||'%' or exists(select 1 from users u where u.org_id=o.id and u.email ilike '%'||$1||'%'))
    order by o.created_at desc limit 300`, [term]);
  return (
    <>
      <div className="page-h"><div><h1>Clientes</h1><p className="muted small" style={{ margin: 0 }}>{rows.length} escritório(s)</p></div>
        <form className="row"><input name="q" defaultValue={term} placeholder="Buscar por nome ou e-mail" style={{ width: 260 }} /><button className="btn sec">Buscar</button></form></div>
      <div className="card"><div className="tablewrap"><table><thead><tr><th>Escritório</th><th>Plano</th><th>Status</th><th>Usuários</th><th>Desde</th></tr></thead><tbody>
        {rows.map((r) => <tr key={r.id}><td><a href={'/admin/clientes/' + r.id}><b>{r.name}</b></a> {r.is_test && <span className="badge gray">teste</span>}<div className="tiny muted">{r.owner_email}</div></td>
          <td>{r.plan_code ? PLAN_NAMES[r.plan_code] : '—'}{r.provider === 'internal' && <span className="tiny muted"> (manual)</span>}</td>
          <td>{r.status ? <span className={'badge ' + (r.status === 'active' ? 'ok' : r.status === 'past_due' ? 'err' : 'gray')}>{STATUS_PT[r.status]}</span> : <span className="badge gray">sem plano</span>}</td>
          <td>{r.users}</td><td className="small">{dday(r.created_at)}</td></tr>)}
        {!rows.length && <tr><td colSpan={5} className="empty">Nenhum cliente encontrado.</td></tr>}
      </tbody></table></div></div>
    </>
  );
}
