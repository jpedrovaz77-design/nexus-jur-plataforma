import { Fragment } from 'react';
import { requireClient } from '@/lib/guard';
import { q } from '@/lib/db';
import { Form, Submit } from '@/components/ui';
import { dt } from '@/lib/format';
import { sendFeedback } from './actions';
export const metadata = { title: 'Avaliar' };
export default async function Avaliar() {
  const s = await requireClient();
  const mine = await q('select rating,comment,created_at from feedback where user_id=$1 order by created_at desc limit 10', [s.id]);
  return (
    <>
      <div className="page-h"><h1>Avaliar a plataforma</h1></div>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card"><p className="muted">Sua opinião vai direto para a equipe Nexus Jur.</p>
          <Form action={sendFeedback}>
            <div className="field"><label>Nota</label><div className="stars">{[5, 4, 3, 2, 1].map((n) => <Fragment key={n}><input type="radio" id={'r' + n} name="rating" value={n} required /><label htmlFor={'r' + n} title={n + ' estrela(s)'}>★</label></Fragment>)}</div></div>
            <div className="field"><label>Comentário (opcional)</label><textarea name="comment" maxLength={2000} placeholder="O que está bom? O que podemos melhorar?" /></div>
            <Submit pendingText="Enviando...">Enviar avaliação</Submit>
          </Form>
        </div>
        <div className="card"><h2>Suas avaliações</h2>
          {mine.length ? mine.map((f, i) => <div key={i} style={{ marginBottom: 10 }}><span style={{ color: '#e0a100' }}>{'★'.repeat(f.rating)}</span><span style={{ color: '#ddd' }}>{'★'.repeat(5 - f.rating)}</span> <span className="tiny muted">{dt(f.created_at)}</span>{f.comment && <div className="small">{f.comment}</div>}</div>) : <div className="empty">Nenhuma ainda.</div>}
        </div>
      </div>
    </>
  );
}
