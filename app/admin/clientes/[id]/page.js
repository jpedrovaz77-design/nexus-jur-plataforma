import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/guard';
import { q, one } from '@/lib/db';
import { PLAN_NAMES } from '@/lib/plans';
import { brl, dt, STATUS_PT } from '@/lib/format';
import LinkForm from '@/app/app/equipe/LinkForm';
import { adminToggleUser, adminResetLink, adminSetPlan } from '../../actions';
export const metadata = { title: 'Cliente' };
export default async function Cliente({ params }) {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/.test(params.id)) notFound();
  const org = await one('select * from organizations where id=$1', [params.id]);
  if (!org) notFound();
  const [users, subs, orders, usage] = await Promise.all([
    q('select id,name,email,title,org_role,active,last_login_at,is_test from users where org_id=$1 order by org_role, name', [org.id]),
    q('select * from subscriptions where org_id=$1 order by updated_at desc limit 10', [org.id]),
    q('select o.*, p.name plan_name from orders o join plans p on p.code=o.plan_code where o.org_id=$1 order by o.created_at desc limit 20', [org.id]),
    one(`select (select count(*) from tasks where org_id=$1)::int tasks, (select count(*) from events where org_id=$1)::int events, (select count(*) from messages where org_id=$1)::int messages`, [org.id]),
  ]);
  return (
    <>
      <div className="page-h"><div><a className="small" href="/admin/clientes">← Clientes</a><h1>{org.name} {org.is_test && <span className="badge gray">conta de teste</span>}</h1><p className="muted small" style={{ margin: 0 }}>Cliente desde {dt(org.created_at)} · {usage.tasks} tarefas · {usage.events} compromissos · {usage.messages} mensagens</p></div></div>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card"><h2>Usuários</h2><div className="tablewrap"><table><tbody>
          {users.map((u) => <tr key={u.id}><td><b>{u.name}</b> {u.org_role === 'owner' && <span className="badge">responsável</span>} {!u.active && <span className="badge gray">desativado</span>}<div className="tiny muted">{u.email} · último acesso {u.last_login_at ? dt(u.last_login_at) : 'nunca'}</div></td>
            <td><div className="stack" style={{ gap: 6 }}>
              <LinkForm action={adminToggleUser} label={u.active ? 'Desativar' : 'Reativar'} className={u.active ? 'btn danger sm' : 'btn sec sm'}><input type="hidden" name="id" value={u.id} /></LinkForm>
              {u.active && <LinkForm action={adminResetLink} label="Link de senha" className="btn ghost sm" pendingText="Gerando..."><input type="hidden" name="id" value={u.id} /></LinkForm>}
            </div></td></tr>)}
        </tbody></table></div></div>
        <div className="stack">
          <div className="card"><h2>Assinaturas</h2>
            {subs.length ? <table><tbody>{subs.map((s) => <tr key={s.id}><td>{PLAN_NAMES[s.plan_code]}<div className="tiny muted">{s.provider === 'internal' ? 'manual' : 'Stripe'} · {dt(s.updated_at)}</div></td><td><span className={'badge ' + (s.status === 'active' ? 'ok' : 'gray')}>{STATUS_PT[s.status]}</span></td></tr>)}</tbody></table> : <p className="muted small">Sem assinaturas.</p>}
            <h3 style={{ marginTop: 14 }}>Plano manual (contrato fora do Stripe)</h3>
            <LinkForm action={adminSetPlan} label="Aplicar" className="btn sec sm">
              <input type="hidden" name="org" value={org.id} />
              <div className="field"><select name="plan" defaultValue="enterprise"><option value="office">Nexus Office</option><option value="business">Nexus Business</option><option value="enterprise">Nexus Enterprise</option><option value="none">Cancelar plano manual</option></select></div>
            </LinkForm>
          </div>
          <div className="card"><h2>Pedidos</h2>
            {orders.length ? <table><tbody>{orders.map((o) => <tr key={o.id}><td className="small">{dt(o.created_at)}<div className="tiny muted">{o.plan_name}</div></td><td>{brl(o.amount_cents)}</td><td><span className="badge">{STATUS_PT[o.status]}</span></td></tr>)}</tbody></table> : <p className="muted small">Nenhum pedido.</p>}
          </div>
        </div>
      </div>
    </>
  );
}
