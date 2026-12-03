'use server';
import { q, one } from '@/lib/db';
import { S } from '@/lib/validate';
import { safe, form } from '@/lib/action';
import { actionClient, UserError } from '@/lib/guard';
import { activity } from '@/lib/log';
export const sendFeedback = safe('feedback', async (fd) => {
  const s = await actionClient(null);
  const d = S.feedback.parse(form(fd));
  const recent = await one("select count(*)::int n from feedback where user_id=$1 and created_at > now()-interval '1 day'", [s.id]);
  if (recent.n >= 5) throw new UserError('Você já enviou várias avaliações hoje. Obrigado!');
  await q('insert into feedback(org_id,user_id,rating,comment) values($1,$2,$3,$4)', [s.org_id, s.id, d.rating, d.comment]);
  await activity({ orgId: s.org_id, userId: s.id, action: `avaliou a plataforma com ${d.rating} estrela(s)` });
  return { msg: 'Obrigado! Sua avaliação foi registrada.' };
});
