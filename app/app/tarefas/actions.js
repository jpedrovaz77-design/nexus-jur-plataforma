'use server';
import { redirect } from 'next/navigation';
import { q, one, tx } from '@/lib/db';
import { S, uuid } from '@/lib/validate';
import { safe, form } from '@/lib/action';
import { actionClient, UserError } from '@/lib/guard';
import { activity } from '@/lib/log';
import { STATUS_PT } from '@/lib/format';

async function checkAssignee(orgId, id) {
  if (!id) return;
  const ok = await one('select 1 from users where id=$1 and org_id=$2 and active', [id, orgId]);
  if (!ok) throw new UserError('O responsável escolhido não faz parte do escritório.');
}

export const createTask = safe('task.create', async (fd) => {
  const s = await actionClient('tarefas');
  const d = S.task.parse(form(fd));
  await checkAssignee(s.org_id, d.assignee_id);
  const t = await tx(async (x) => {
    const t = await x.one(`insert into tasks(org_id,title,description,status,priority,due_date,process_number,assignee_id,created_by)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`, [s.org_id, d.title, d.description, d.status, d.priority, d.due_date, d.process_number, d.assignee_id, s.id]);
    await x.q('insert into task_history(task_id,org_id,user_id,action) values($1,$2,$3,$4)', [t.id, s.org_id, s.id, 'criou a tarefa']);
    return t;
  });
  await activity({ orgId: s.org_id, userId: s.id, action: `criou a tarefa "${d.title}"` });
  redirect('/app/tarefas?t=' + t.id);
});

export const updateTask = safe('task.update', async (fd) => {
  const s = await actionClient('tarefas');
  const id = uuid.parse(fd.get('id'));
  const d = S.task.parse(form(fd));
  await checkAssignee(s.org_id, d.assignee_id);
  const old = await one('select * from tasks where id=$1 and org_id=$2', [id, s.org_id]);
  if (!old) throw new UserError('Tarefa não encontrada.');
  const changes = [];
  if (old.status !== d.status) changes.push(`moveu para "${STATUS_PT[d.status]}"`);
  if (old.title !== d.title) changes.push('alterou o título');
  if ((old.assignee_id || null) !== d.assignee_id) changes.push('trocou o responsável');
  if ((old.due_date || null) !== d.due_date) changes.push('alterou o prazo');
  if (old.priority !== d.priority) changes.push(`definiu prioridade ${d.priority}`);
  if ((old.description || null) !== d.description || (old.process_number || null) !== d.process_number) changes.push('editou os detalhes');
  if (!changes.length) return { msg: 'Nada para salvar.' };
  await tx(async (x) => {
    await x.q(`update tasks set title=$3,description=$4,status=$5,priority=$6,due_date=$7,process_number=$8,assignee_id=$9,updated_at=now() where id=$1 and org_id=$2`,
      [id, s.org_id, d.title, d.description, d.status, d.priority, d.due_date, d.process_number, d.assignee_id]);
    for (const c of changes) await x.q('insert into task_history(task_id,org_id,user_id,action) values($1,$2,$3,$4)', [id, s.org_id, s.id, c]);
  });
  await activity({ orgId: s.org_id, userId: s.id, action: `atualizou a tarefa "${d.title}" (${changes.join(', ')})` });
  return { msg: 'Tarefa salva.' };
});

export const moveTask = safe('task.move', async (fd) => {
  const s = await actionClient('tarefas');
  const id = uuid.parse(fd.get('id'));
  const status = String(fd.get('status'));
  if (!STATUS_PT[status] || !['todo', 'doing', 'review', 'done'].includes(status)) throw new UserError('Status inválido.');
  const t = await one('update tasks set status=$3, updated_at=now() where id=$1 and org_id=$2 returning title', [id, s.org_id, status]);
  if (!t) throw new UserError('Tarefa não encontrada.');
  await q('insert into task_history(task_id,org_id,user_id,action) values($1,$2,$3,$4)', [id, s.org_id, s.id, `moveu para "${STATUS_PT[status]}"`]);
  await activity({ orgId: s.org_id, userId: s.id, action: `moveu "${t.title}" para ${STATUS_PT[status]}` });
});

export const deleteTask = safe('task.delete', async (fd) => {
  const s = await actionClient('tarefas');
  const id = uuid.parse(fd.get('id'));
  const t = await one('delete from tasks where id=$1 and org_id=$2 returning title', [id, s.org_id]);
  if (!t) throw new UserError('Tarefa não encontrada.');
  await activity({ orgId: s.org_id, userId: s.id, action: `excluiu a tarefa "${t.title}"` });
  redirect('/app/tarefas');
});

export const addComment = safe('task.comment', async (fd) => {
  const s = await actionClient('tarefas');
  const id = uuid.parse(fd.get('id'));
  const { body } = S.message.parse({ body: fd.get('body') });
  const t = await one('select title from tasks where id=$1 and org_id=$2', [id, s.org_id]);
  if (!t) throw new UserError('Tarefa não encontrada.');
  await q('insert into task_comments(task_id,org_id,user_id,body) values($1,$2,$3,$4)', [id, s.org_id, s.id, body]);
  await q('insert into task_history(task_id,org_id,user_id,action) values($1,$2,$3,$4)', [id, s.org_id, s.id, 'comentou']);
});
