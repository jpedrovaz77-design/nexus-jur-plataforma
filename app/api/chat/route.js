import { q, one } from '@/lib/db';
import { actionClient, UserError } from '@/lib/guard';
import { S } from '@/lib/validate';
import { api, json } from '@/lib/http';
export const dynamic = 'force-dynamic';

async function member(s, c) {
  if (!/^[0-9a-f-]{36}$/.test(c || '')) throw new UserError('Conversa inválida.');
  const ok = await one('select 1 from conversation_members cm join conversations v on v.id=cm.conversation_id where cm.conversation_id=$1 and cm.user_id=$2 and v.org_id=$3', [c, s.id, s.org_id]);
  if (!ok) throw new UserError('Você não participa desta conversa.');
}
export const GET = api('chat.get', async (req) => {
  const s = await actionClient('chat');
  const u = new URL(req.url); const c = u.searchParams.get('c'); const after = u.searchParams.get('after');
  await member(s, c);
  const rows = await q(`select m.id,m.body,m.created_at,m.user_id,u.name from messages m left join users u on u.id=m.user_id
    where m.conversation_id=$1 ${after ? 'and m.created_at > $2' : ''} order by m.created_at desc limit 200`, after ? [c, after] : [c]);
  await q('update conversation_members set last_read_at=now() where conversation_id=$1 and user_id=$2', [c, s.id]);
  return json({ me: s.id, messages: rows.reverse() });
});
export const POST = api('chat.post', async (req) => {
  const s = await actionClient('chat');
  const b = await req.json().catch(() => ({}));
  await member(s, b.c);
  const { body } = S.message.parse({ body: b.body });
  const m = await one('insert into messages(conversation_id,org_id,user_id,body) values($1,$2,$3,$4) returning id,body,created_at,user_id', [b.c, s.org_id, s.id, body]);
  await q('update conversation_members set last_read_at=now() where conversation_id=$1 and user_id=$2', [b.c, s.id]);
  return json({ message: { ...m, name: s.name } }, 201);
});
