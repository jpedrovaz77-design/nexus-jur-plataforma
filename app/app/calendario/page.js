import { requireClient, isLawyer } from '@/lib/guard';
import { canUse } from '@/lib/plans';
import { q } from '@/lib/db';
import Locked from '@/components/Locked';
import { Form, Submit } from '@/components/ui';
import { EVENT_PT } from '@/lib/format';
import { createEvent, validateEvent, deleteEvent } from './actions';
export const metadata = { title: 'Calendário' };
const TZ = 'America/Sao_Paulo';
const ymd = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });
const hm = (d) => new Date(d).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export default async function Calendario({ searchParams }) {
  const s = await requireClient();
  if (!canUse(s.plan, 'calendario')) return <Locked moduleKey="calendario" plan={s.plan} />;
  const today = ymd(new Date());
  const m = /^\d{4}-\d{2}$/.test(searchParams.m || '') ? searchParams.m : today.slice(0, 7);
  const [Y, M] = m.split('-').map(Number);
  const sel = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.d || '') ? searchParams.d : (today.startsWith(m) ? today : `${m}-01`);
  const first = new Date(Date.UTC(Y, M - 1, 1));
  const gridStart = new Date(first); gridStart.setUTCDate(1 - first.getUTCDay());
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(gridStart); d.setUTCDate(gridStart.getUTCDate() + i); return d.toISOString().slice(0, 10); });
  const events = await q(`select e.*, v.name validator from events e left join users v on v.id=e.validated_by
    where e.org_id=$1 and e.starts_at >= $2::date - interval '1 day' and e.starts_at < $3::date + interval '2 day' order by e.starts_at`, [s.org_id, days[0], days[41]]);
  const byDay = {}; for (const e of events) (byDay[ymd(e.starts_at)] ||= []).push(e);
  const prev = new Date(Date.UTC(Y, M - 2, 1)).toISOString().slice(0, 7), next = new Date(Date.UTC(Y, M, 1)).toISOString().slice(0, 7);
  const dayEvents = byDay[sel] || [];
  const lawyer = isLawyer(s);
  return (
    <>
      <div className="page-h"><div><h1>Calendário e prazos</h1><p className="muted small" style={{ margin: 0 }}>Horários de Brasília. Prazos precisam de validação por um advogado.</p></div></div>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="row between" style={{ marginBottom: 10 }}><a className="btn ghost sm" href={`?m=${prev}`}>←</a><h2 style={{ margin: 0 }}>{MESES[M - 1]} {Y}</h2><a className="btn ghost sm" href={`?m=${next}`}>→</a></div>
          <div className="cal">
            {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <div key={i} className="h">{d}</div>)}
            {days.map((d) => (
              <a key={d} href={`?m=${m}&d=${d}`} className={(d.startsWith(m) ? '' : 'out ') + (d === today ? 'today ' : '') + (d === sel ? 'sel' : '')}>
                {Number(d.slice(8))}<div className="dots">{(byDay[d] || []).slice(0, 4).map((e) => <i key={e.id} style={e.type === 'prazo' ? { background: e.validated_at ? '#22a06b' : '#e0a100' } : null} />)}</div>
              </a>
            ))}
          </div>
          <p className="tiny muted" style={{ marginTop: 8 }}><span className="dot ok" />prazo validado <span className="dot warn" style={{ marginLeft: 10 }} />prazo aguardando validação</p>
        </div>
        <div className="stack">
          <div className="card">
            <h2>{new Date(sel + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</h2>
            {dayEvents.length ? dayEvents.map((e) => (
              <div key={e.id} className="card flat" style={{ padding: 12, marginBottom: 8 }}>
                <div className="row between"><b>{hm(e.starts_at)} · {e.title}</b><span className={'badge ' + (e.type === 'prazo' ? (e.validated_at ? 'ok' : 'warn') : '')}>{EVENT_PT[e.type]}{e.type === 'prazo' ? (e.validated_at ? ' validado' : ' a validar') : ''}</span></div>
                {e.location && <div className="small muted">{e.location}</div>}
                {e.notes && <div className="small" style={{ whiteSpace: 'pre-wrap' }}>{e.notes}</div>}
                {e.validator && <div className="tiny muted">Validado por {e.validator}</div>}
                <div className="row" style={{ marginTop: 6 }}>
                  {e.type === 'prazo' && !e.validated_at && lawyer && <Form action={validateEvent} reset={false}><input type="hidden" name="id" value={e.id} /><Submit className="btn sec sm" pendingText="Validando...">Validar prazo</Submit></Form>}
                  <Form action={deleteEvent} reset={false}><input type="hidden" name="id" value={e.id} /><Submit className="btn danger sm" pendingText="Removendo...">Remover</Submit></Form>
                </div>
              </div>
            )) : <div className="empty">Nada agendado neste dia.</div>}
          </div>
          <div className="card">
            <h2>Novo compromisso</h2>
            <Form action={createEvent}>
              <div className="field"><label>Título</label><input name="title" required minLength={2} maxLength={200} /></div>
              <div className="grid g2" style={{ gap: 12 }}>
                <div className="field"><label>Tipo</label><select name="type"><option value="audiencia">Audiência</option><option value="prazo">Prazo</option><option value="reuniao">Reunião</option><option value="outro">Outro</option></select></div>
                <div className="field"><label>Data</label><input type="date" name="date" defaultValue={sel} required /></div>
                <div className="field"><label>Horário</label><input type="time" name="time" defaultValue="09:00" required /></div>
                <div className="field"><label>Local</label><input name="location" maxLength={200} /></div>
              </div>
              <div className="field"><label>Observações</label><textarea name="notes" maxLength={2000} /></div>
              <Submit>Salvar</Submit>
            </Form>
          </div>
        </div>
      </div>
    </>
  );
}
