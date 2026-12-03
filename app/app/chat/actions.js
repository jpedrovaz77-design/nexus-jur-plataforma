'use server';
import { redirect } from 'next/navigation';
import { q, tx } from '@/lib/db';
import { safe } from '@/lib/action';
import { actionClient, UserError } from '@/lib/guard';
import { activity } from '@/lib/log';

export const createConversation = safe('chat.create', async (fd) => {
  const s = await actionClient('chat');
  const ids = [...new Set(fd.getAll('members').map(String).filter((v) => /^[0-9a-f-]{36}$/.test(v) && v !== s.id))];
  if (!ids.length) throw new UserError('Escolha pelo menos uma pessoa.');
  const name = String(fd.get('name') || '').trim().slice(0, 80) || null;
  const valid = await q('select id from users where org_id=$1 and active and id = any($2::uuid[])', [s.org_id, ids]);
  if (valid.length !== ids.length) throw new UserError('Há pessoas que não fazem parte do escritório.');
  const isGroup = ids.length > 1 || !!name;
  if (!isGroup) {
    const ex = await q(`select v.id from conversations v where v.org_id=$1 and not v.is_group
      and exists(select 1 from conversation_members where conversation_id=v.id and user_id=$2)
      and exists(select 1 from conversation_members where conversation_id=v.id and user_id=$3)`, [s.org_id, s.id, ids[0]]);
    if (ex[0]) redirect('/app/chat?c=' + ex[0].id);
  }
  const c = await tx(async (x) => {
    const c = await x.one('insert into conversations(org_id,name,is_group,created_by) values($1,$2,$3,$4) returning id', [s.org_id, name, isGroup, s.id]);
    for (const u of [s.id, ...ids]) await x.q('insert into conversation_members(conversation_id,user_id) values($1,$2)', [c.id, u]);
    return c;
  });
  await activity({ orgId: s.org_id, userId: s.id, action: isGroup ? `criou o grupo "${name || 'sem nome'}"` : 'iniciou uma conversa' });
  redirect('/app/chat?c=' + c.id);
});
