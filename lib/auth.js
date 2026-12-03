import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { cookies, headers } from 'next/headers';
import { one, q } from './db';

export const COOKIE = 'nx_session';
const SESSION_DAYS = 30;

export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const randomToken = () => crypto.randomBytes(32).toString('base64url');
export const hashPassword = (pw) => bcrypt.hash(pw, 12);
export const checkPassword = (pw, hash) => bcrypt.compare(pw, hash);

// Hash fixo para comparar quando o e-mail não existe: o tempo de resposta fica igual.
let DUMMY_HASH = null;
export const checkPasswordOrDummy = async (pw, hash) => {
  if (!hash) { DUMMY_HASH = DUMMY_HASH || bcrypt.hashSync('nexus-dummy-' + Math.random(), 12); await bcrypt.compare(pw, DUMMY_HASH); return false; }
  return bcrypt.compare(pw, hash);
};

export function clientIp() {
  const h = headers();
  return (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'local';
}

export async function createSession(userId) {
  const token = randomToken();
  const h = headers();
  const exp = new Date(Date.now() + SESSION_DAYS * 864e5);
  await q('insert into sessions(token_hash,user_id,expires_at,ip,user_agent) values($1,$2,$3,$4,$5)', [sha256(token), userId, exp, clientIp(), (h.get('user-agent') || '').slice(0, 300)]);
  cookies().set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', expires: exp });
}

export async function destroySession() {
  const t = cookies().get(COOKIE)?.value;
  if (t) await q('delete from sessions where token_hash=$1', [sha256(t)]);
  cookies().set(COOKIE, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
}

// Lê a sessão do cookie, confere no banco e devolve usuário + escritório + plano ativo.
export async function getSession() {
  const t = cookies().get(COOKIE)?.value;
  if (!t) return null;
  const row = await one(
    `select s.id as session_id, s.expires_at, s.last_seen_at,
            u.id, u.email, u.name, u.role, u.org_role, u.title, u.org_id, u.is_test, u.active,
            o.name as org_name, o.is_test as org_is_test,
            (select sub.plan_code from subscriptions sub where sub.org_id=u.org_id and sub.status='active' order by sub.updated_at desc limit 1) as plan,
            (select sub.status from subscriptions sub where sub.org_id=u.org_id order by sub.updated_at desc limit 1) as sub_status
       from sessions s join users u on u.id=s.user_id left join organizations o on o.id=u.org_id
      where s.token_hash=$1 and s.expires_at > now()`,
    [sha256(t)]
  );
  if (!row || !row.active) return null;
  // renova a sessão de quem está usando (no máximo uma escrita a cada 10 minutos)
  if (Date.now() - new Date(row.last_seen_at).getTime() > 10 * 60e3) {
    await q('update sessions set last_seen_at=now(), expires_at=$2 where id=$1', [row.session_id, new Date(Date.now() + SESSION_DAYS * 864e5)]);
  }
  return row;
}

// Login: limita tentativas por e-mail e por IP, registra tudo.
export const LIMITS = { emailFails: 5, ipFails: 20, windowMin: 15 };
export async function loginBlocked(email, ip) {
  const r = await one(
    `select
       (select count(*) from login_attempts where email=$1 and not success and created_at > now() - ($3 || ' minutes')::interval)::int as by_email,
       (select count(*) from login_attempts where ip=$2 and not success and created_at > now() - ($3 || ' minutes')::interval)::int as by_ip`,
    [email, ip, String(LIMITS.windowMin)]
  );
  return r.by_email >= LIMITS.emailFails || r.by_ip >= LIMITS.ipFails;
}
export async function recordAttempt(email, ip, success) {
  await q('insert into login_attempts(email,ip,success) values($1,$2,$3)', [email, ip, success]);
}
