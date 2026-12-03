import { requireClient } from '@/lib/guard';
import { canUse } from '@/lib/plans';
import { q, one } from '@/lib/db';
import Locked from '@/components/Locked';
import { Form, Submit } from '@/components/ui';
import { dday, dt, STATUS_PT } from '@/lib/format';
import TaskFields from './TaskFields';
import { createTask, updateTask, deleteTask, addComment, moveTask } from './actions';
export const metadata = { title: 'Tarefas' };
const COLS = ['todo', 'doing', 'review', 'done'];
const NEXT = { todo: 'doing', doing: 'review', review: 'done' };

export default async function Tarefas({ searchParams }) {
  const s = await requireClient();
  if (!canUse(s.plan, 'tarefas')) return <Locked moduleKey="tarefas" plan={s.plan} />;
  const only = searchParams.minhas === '1';
  const [tasks, team] = await Promise.all([
    q(`select t.id,t.title,t.status,t.priority,t.due_date,t.process_number,u.name assignee,
        (select count(*) from task_comments c where c.task_id=t.id)::int comments
       from tasks t left join users u on u.id=t.assignee_id where t.org_id=$1 ${only ? 'and t.assignee_id=$2' : ''}
       order by case t.priority when 'alta' then 0 when 'normal' then 1 else 2 end, t.due_date nulls last, t.created_at desc limit 400`, only ? [s.org_id, s.id] : [s.org_id]),
    q('select id,name from users where org_id=$1 and active order by name', [s.org_id]),
  ]);
  let open = null, comments = [], history = [];
  if (searchParams.t && /^[0-9a-f-]{36}$/.test(searchParams.t)) {
    open = await one('select t.*, c.name creator from tasks t left join users c on c.id=t.created_by where t.id=$1 and t.org_id=$2', [searchParams.t, s.org_id]);
    if (open) [comments, history] = await Promise.all([
      q('select c.body,c.created_at,u.name from task_comments c left join users u on u.id=c.user_id where c.task_id=$1 order by c.created_at', [open.id]),
      q('select h.action,h.created_at,u.name from task_history h left join users u on u.id=h.user_id where h.task_id=$1 order by h.created_at desc limit 30', [open.id]),
    ]);
  }
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <div className="page-h">
        <div><h1>Tarefas</h1><p className="muted small" style={{ margin: 0 }}>{tasks.length} tarefa(s){only ? ' atribuídas a você' : ' no escritório'}</p></div>
        <div className="row"><a className="btn sec" href={only ? '/app/tarefas' : '/app/tarefas?minhas=1'}>{only ? 'Ver todas' : 'Só as minhas'}</a><a className="btn" href="/app/tarefas?nova=1">Nova tarefa</a></div>
      </div>
      {!tasks.length && <div className="card empty" style={{ marginBottom: 16 }}>Nenhuma tarefa ainda. Crie a primeira em “Nova tarefa”.</div>}
      <div className="kanban">
        {COLS.map((c) => {
          const list = tasks.filter((t) => t.status === c);
          return (
            <section key={c} className="col"><h3><span>{STATUS_PT[c]}</span><span className="badge">{list.length}</span></h3>
              {list.map((t) => (
                <div key={t.id} className={'task pri-' + t.priority}>
                  <a href={'/app/tarefas?t=' + t.id} style={{ textDecoration: 'none', color: 'inherit' }}><div className="t">{t.title}</div></a>
                  <div className="row tiny muted" style={{ gap: 6 }}>
                    {t.due_date && <span className={'badge ' + (t.due_date < today && c !== 'done' ? 'err' : 'gray')}>{dday(t.due_date + 'T12:00:00')}</span>}
                    {t.assignee && <span>{t.assignee}</span>}{t.comments > 0 && <span>💬 {t.comments}</span>}
                  </div>
                  {NEXT[c] && <Form action={moveTask} reset={false}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value={NEXT[c]} /><Submit className="btn ghost sm" pendingText="Movendo...">Mover para {STATUS_PT[NEXT[c]]} →</Submit></Form>}
                </div>
              ))}
            </section>
          );
        })}
      </div>

      {searchParams.nova === '1' && (
        <><a className="drawer-bg" href="/app/tarefas" aria-label="Fechar" /><aside className="drawer" role="dialog" aria-label="Nova tarefa">
          <div className="row between"><h2>Nova tarefa</h2><a className="btn ghost" href="/app/tarefas">Fechar</a></div>
          <Form action={createTask}><TaskFields team={team} t={{ assignee_id: s.id }} /><Submit>Criar tarefa</Submit></Form>
        </aside></>
      )}
      {searchParams.t && (
        <><a className="drawer-bg" href="/app/tarefas" aria-label="Fechar" /><aside className="drawer" role="dialog" aria-label="Tarefa">
          <div className="row between"><h2>{open ? 'Tarefa' : 'Tarefa não encontrada'}</h2><a className="btn ghost" href="/app/tarefas">Fechar</a></div>
          {open && <>
            <p className="tiny muted">Criada por {open.creator || '—'} em {dt(open.created_at)}</p>
            <Form action={updateTask} reset={false}><input type="hidden" name="id" value={open.id} /><TaskFields t={open} team={team} />
              <div className="row between"><Submit>Salvar alterações</Submit></div></Form>
            <Form action={deleteTask} reset={false}><input type="hidden" name="id" value={open.id} /><div style={{ marginTop: 10 }}><Submit className="btn danger sm" pendingText="Excluindo...">Excluir tarefa</Submit></div></Form>
            <h3 style={{ marginTop: 24 }}>Comentários</h3>
            {comments.length ? comments.map((c, i) => <div key={i} className="card flat" style={{ padding: 12, marginBottom: 8 }}><div className="tiny muted">{c.name || '—'} · {dt(c.created_at)}</div><div style={{ whiteSpace: 'pre-wrap' }}>{c.body}</div></div>) : <p className="small muted">Sem comentários.</p>}
            <Form action={addComment}><input type="hidden" name="id" value={open.id} /><div className="field"><textarea name="body" required maxLength={4000} placeholder="Escreva um comentário..." /></div><Submit className="btn sec sm" pendingText="Enviando...">Comentar</Submit></Form>
            <h3 style={{ marginTop: 24 }}>Histórico</h3>
            <table><tbody>{history.map((h, i) => <tr key={i}><td className="small">{h.name || '—'} {h.action}</td><td className="tiny muted" style={{ whiteSpace: 'nowrap' }}>{dt(h.created_at)}</td></tr>)}</tbody></table>
          </>}
        </aside></>
      )}
    </>
  );
}
