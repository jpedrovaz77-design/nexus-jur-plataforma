import { requireClient } from '@/lib/guard';
import { canUse } from '@/lib/plans';
import { q } from '@/lib/db';
import Locked from '@/components/Locked';
import { Form, Submit } from '@/components/ui';
import ChatPane from './ChatPane';
import { createConversation } from './actions';
export const metadata = { title: 'Conversas' };

export default async function Chat({ searchParams }) {
  const s = await requireClient();
  if (!canUse(s.plan, 'chat')) return <Locked moduleKey="chat" plan={s.plan} />;
  const [convs, team] = await Promise.all([
    q(`select v.id, v.is_group, coalesce(v.name, (select string_agg(u.name, ', ') from conversation_members m2 join users u on u.id=m2.user_id where m2.conversation_id=v.id and m2.user_id<>$1)) as title,
        (select count(*) from messages x where x.conversation_id=v.id and x.created_at > cm.last_read_at and x.user_id<>$1)::int unread,
        (select max(created_at) from messages x where x.conversation_id=v.id) last_at
       from conversations v join conversation_members cm on cm.conversation_id=v.id and cm.user_id=$1
      where v.org_id=$2 order by last_at desc nulls last, v.created_at desc`, [s.id, s.org_id]),
    q('select id,name,title from users where org_id=$1 and active and id<>$2 order by name', [s.org_id, s.id]),
  ]);
  const cur = convs.find((c) => c.id === searchParams.c);
  return (
    <>
      <div className="page-h"><h1>Conversas</h1></div>
      <div className="chat">
        <div className="card list">
          {convs.map((c) => <a key={c.id} href={'?c=' + c.id} className={'conv' + (cur?.id === c.id ? ' on' : '')}><div className="row between"><span>{c.is_group ? '👥 ' : ''}{c.title || 'Só você'}</span>{c.unread > 0 && <span className="badge">{c.unread}</span>}</div></a>)}
          {!convs.length && <p className="small muted">Nenhuma conversa ainda.</p>}
          <h3 style={{ marginTop: 16 }}>Nova conversa</h3>
          {team.length ? (
            <Form action={createConversation}>
              <div className="field" style={{ maxHeight: 160, overflowY: 'auto' }}>{team.map((u) => <label key={u.id} className="row small" style={{ fontWeight: 400 }}><input type="checkbox" name="members" value={u.id} /> {u.name}</label>)}</div>
              <div className="field"><input name="name" placeholder="Nome do grupo (opcional)" maxLength={80} /></div>
              <Submit className="btn sec sm" pendingText="Criando...">Começar</Submit>
            </Form>
          ) : <p className="small muted">Adicione pessoas em <a href="/app/equipe">Equipe</a> para conversar.</p>}
        </div>
        {cur ? <ChatPane c={cur.id} title={cur.title || 'Conversa'} /> : <div className="card empty">Escolha uma conversa ou comece uma nova.</div>}
      </div>
    </>
  );
}
