import { q } from './db';

export async function activity({ orgId = null, userId = null, scope = 'app', action, details = null, ip = null }) {
  try {
    await q('insert into activity_logs(org_id,user_id,scope,action,details,ip) values($1,$2,$3,$4,$5,$6)', [orgId, userId, scope, action, details, ip]);
  } catch (e) { console.error('activity log failed', e.message); }
}
export async function logError(source, err, details = null) {
  const message = (err && err.message) || String(err);
  console.error(`[${source}]`, message);
  try {
    await q('insert into error_logs(source,message,details) values($1,$2,$3)', [source, message.slice(0, 2000), details]);
  } catch (e) { console.error('error log failed', e.message); }
}
