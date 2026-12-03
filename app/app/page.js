import { requireClient } from '@/lib/guard';
import { q, one } from '@/lib/db';
import { PLAN_NAMES, canUse } from '@/lib/plans';
import { dt, dday, EVENT_PT, STATUS_PT } from '@/lib/format';
export const metadata = { title: 'Painel' };

export default async function Painel() {
  const s = await requireClient();
  if (!canUse(s.plan, 'painel')) {
    return (
      <div className="card" style={{ maxWidth: 640 }}>
        <h1>Bem-vindo(a), {s.name.split(' ')[0]}</h1>
        <p className="muted">{s.sub_status === 'pending' ? 'Estamos aguardando a confirmação do pagamento. Assim que o provedor confirmar, os módulos são liberados automaticamente.' : 'Para usar tarefas, calendário, conversas e os demais módulos, ative um plano para o escritório.'}</p>
        <a className="btn" href="/app/assinatura">{s.sub_status === 'pending' ? 'Ver status do pagamento' : 'Escolher plano'}</a>
      </div>
    );
  }
  const [c, mine, events, recent] = await Promise.all([
    one(`select
      (select count(*) from tasks where org_id=$1 and status<>'done')::int open_tasks,
      (select count(*) from tasks where org_id=$1 and status<>'done' and due_date < current_date)::int late_tasks,
      (select count(*) from events where org_id=$1 and starts_at between now() and now()+interval '7 days')::int week_events,
      (select count(*) from users where org_id=$1 and active)::int team,
      (select count(*) from messages m join conversation_members cm on cm.conversation_id=m.conversation_id and cm.user_id=$2
         where m.created_at > cm.last_read_at and m.user_id <> $2)::int unread`, [s.org_id, s.id]),
    q(`select id,title,status,priority,due_date from tasks where org_id=$1 and assignee_id=$2 and status<>'done' order by due_date nulls last, created_at limit 6`, [s.org_id, s.id]),
    q(`select id,title,type,starts_at,validated_at from events where org_id=$1 and starts_at >= now() order by starts_at limit 6`, [s.org_id]),
    q(`select a.action,a.created_at,u.name from activity_logs a left join users u on u.id=a.user_id where a.org_id=$1 and a.scope='app' order by a.created_at desc limit 6`, [s.org_id]),
  ]);
  const K = [['Tarefas abertas', c.open_tasks], ['Tarefas atrasadas', c.late_tasks], ['Compromissos em 7 dias', c.week_events], ['Mensagens não lidas', c.unread], ['Pessoas na equipe', c.team]];
  return (
    <>
      <div className="page-h"><div><h1>Olá, {s.name.split(' ')[0]}</h1><p className="muted small" style={{ margin: 0 }}>{s.org_name} · {PLAN_NAMES[s.plan]}</p></div>
        <div className="row"><a className="btn sec" href="/app/calendario">Novo compromisso</a><a className="btn" href="/app/tarefas?nova=1">Nova tarefa</a></div></div>
      <div className="grid g4" style={{ marginBottom: 16 }}>{K.map(([l, v]) => <div key={l} className="card kpi"><div className="v">{v}</div><div className="l">{l}</div></div>)}</div>
      <div className="grid g2">
        <div className="card"><h2>Minhas tarefas</h2>
          {mine.length ? mine.map((t) => <a key={t.id} className={'task pri-' + t.priority} href={'/app/tarefas?t=' + t.id}><div className="t">{t.title}</div><div className="row tiny muted"><span className="badge">{STATUS_PT[t.status]}</span>{t.due_date && <span>Prazo {dday(t.due_date + 'T12:00:00')}</span>}</div></a>)
            : <div className="empty">Nenhuma tarefa atribuída a você.</div>}
        </div>
        <div className="card"><h2>Próximos compromissos</h2>
          {events.length ? <table><tbody>{events.map((e) => <tr key={e.id}><td><b>{e.title}</b><div className="tiny muted">{EVENT_PT[e.type]}{e.type === 'prazo' && (e.validated_at ? ' · validado' : ' · aguardando validação')}</div></td><td className="small" style={{ whiteSpace: 'nowrap' }}>{dt(e.starts_at)}</td></tr>)}</tbody></table>
            : <div className="empty">Nenhum compromisso futuro. <a href="/app/calendario">Adicionar</a></div>}
        </div>
        <div className="card"><h2>Atividade recente</h2>
          {recent.length ? <table><tbody>{recent.map((a, i) => <tr key={i}><td>{a.name || 'Sistema'} <span className="muted">{a.action}</span></td><td className="tiny muted" style={{ whiteSpace: 'nowrap' }}>{dt(a.created_at)}</td></tr>)}</tbody></table>
            : <div className="empty">Ainda não há atividade registrada.</div>}
        </div>
      </div>
    </>
  );
}
