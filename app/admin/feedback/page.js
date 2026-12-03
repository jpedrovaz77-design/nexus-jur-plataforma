import { requireAdmin } from '@/lib/guard';
import { q, one } from '@/lib/db';
import { dt } from '@/lib/format';
export const metadata = { title: 'Satisfação' };
export default async function Feedback() {
  await requireAdmin();
  const [dist, rows] = await Promise.all([
    q('select rating, count(*)::int n from feedback group by rating order by rating desc'),
    q('select f.*, u.name, u.email, o.name org, o.is_test from feedback f left join users u on u.id=f.user_id left join organizations o on o.id=f.org_id order by f.created_at desc limit 200'),
  ]);
  const total = dist.reduce((a, d) => a + d.n, 0);
  const avg = total ? (dist.reduce((a, d) => a + d.rating * d.n, 0) / total).toFixed(2) : '—';
  return (
    <>
      <div className="page-h"><h1>Satisfação</h1></div>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card"><div className="kpi"><div className="v">{avg} ★</div><div className="l">média de {total} avaliação(ões)</div></div>
          {[5, 4, 3, 2, 1].map((r) => { const n = dist.find((d) => d.rating === r)?.n || 0; return <div key={r} className="row small" style={{ flexWrap: 'nowrap', marginTop: 8 }}><span style={{ width: 30 }}>{r}★</span><div className="meter" style={{ flex: 1 }}><i style={{ width: total ? (n / total) * 100 + '%' : 0 }} /></div><span style={{ width: 30, textAlign: 'right' }}>{n}</span></div>; })}
        </div>
        <div className="card"><h2>Comentários</h2>
          {rows.length ? rows.map((f) => <div key={f.id} style={{ borderBottom: '1px solid var(--line)', padding: '10px 0' }}><span style={{ color: '#e0a100' }}>{'★'.repeat(f.rating)}</span> <b className="small">{f.org || '—'}</b>{f.is_test && <span className="badge gray"> teste</span>} <span className="tiny muted">{f.name} · {dt(f.created_at)}</span>{f.comment && <div className="small">{f.comment}</div>}</div>) : <div className="empty">Nenhuma avaliação ainda.</div>}
        </div>
      </div>
    </>
  );
}
