'use server';
import { q, one } from '@/lib/db';
import { S, uuid } from '@/lib/validate';
import { safe, form } from '@/lib/action';
import { actionClient, isLawyer, UserError } from '@/lib/guard';
import { activity } from '@/lib/log';
import { EVENT_PT } from '@/lib/format';

export const createEvent = safe('event.create', async (fd) => {
  const s = await actionClient('calendario');
  const d = S.event.parse(form(fd));
  // horário informado é de Brasília
  const starts = new Date(`${d.date}T${d.time}:00-03:00`);
  if (isNaN(starts)) throw new UserError('Data ou horário inválido.');
  await q('insert into events(org_id,title,type,starts_at,location,notes,created_by) values($1,$2,$3,$4,$5,$6,$7)', [s.org_id, d.title, d.type, starts, d.location, d.notes, s.id]);
  await activity({ orgId: s.org_id, userId: s.id, action: `agendou ${EVENT_PT[d.type].toLowerCase()} "${d.title}"` });
  return { msg: d.type === 'prazo' ? 'Prazo cadastrado. Ele fica marcado como "aguardando validação" até um advogado conferir.' : 'Compromisso salvo.' };
});
export const validateEvent = safe('event.validate', async (fd) => {
  const s = await actionClient('calendario');
  if (!isLawyer(s)) throw new UserError('Somente advogados(as) ou o responsável do escritório podem validar prazos.');
  const id = uuid.parse(fd.get('id'));
  const e = await one("update events set validated_by=$3, validated_at=now() where id=$1 and org_id=$2 and type='prazo' returning title", [id, s.org_id, s.id]);
  if (!e) throw new UserError('Prazo não encontrado.');
  await activity({ orgId: s.org_id, userId: s.id, action: `validou o prazo "${e.title}"` });
});
export const deleteEvent = safe('event.delete', async (fd) => {
  const s = await actionClient('calendario');
  const id = uuid.parse(fd.get('id'));
  const e = await one('delete from events where id=$1 and org_id=$2 returning title', [id, s.org_id]);
  if (!e) throw new UserError('Compromisso não encontrado.');
  await activity({ orgId: s.org_id, userId: s.id, action: `removeu "${e.title}" da agenda` });
});
