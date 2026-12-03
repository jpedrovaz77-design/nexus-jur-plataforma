import { q, one } from './db';
// Métricas comerciais: contas de teste (is_test) ficam de fora.
export async function overview() {
  const [k, orders, plans, monthly, usage, fb] = await Promise.all([
    one(`select
      (select count(*) from organizations where not is_test)::int clients,
      (select count(distinct s.org_id) from subscriptions s join organizations o on o.id=s.org_id where s.status='active' and not o.is_test)::int active_clients,
      (select count(*) from organizations where not is_test and created_at > now()-interval '30 days')::int new_clients,
      (select count(*) from users u left join organizations o on o.id=u.org_id where u.role='client' and not coalesce(o.is_test,false))::int users,
      (select count(distinct se.user_id) from sessions se join users u on u.id=se.user_id left join organizations o on o.id=u.org_id where se.last_seen_at > now()-interval '7 days' and u.role='client' and not coalesce(o.is_test,false))::int active_users,
      (select coalesce(sum(p.amount_cents),0) from payments p left join organizations o on o.id=p.org_id where p.status='approved' and not coalesce(o.is_test,false))::bigint revenue,
      (select coalesce(sum(p.amount_cents),0) from payments p left join organizations o on o.id=p.org_id where p.status='approved' and p.created_at > now()-interval '30 days' and not coalesce(o.is_test,false))::bigint revenue_30d,
      (select coalesce(sum(pl.price_cents),0) from subscriptions s join plans pl on pl.code=s.plan_code join organizations o on o.id=s.org_id where s.status='active' and s.provider='stripe' and not o.is_test)::bigint mrr,
      (select count(*) from subscriptions s join organizations o on o.id=s.org_id where s.status='past_due' and not o.is_test)::int past_due`),
    q(`select o.status, count(*)::int n, coalesce(sum(o.amount_cents),0)::bigint total from orders o join organizations g on g.id=o.org_id where not g.is_test group by o.status`),
    q(`select s.plan_code, count(*)::int n from subscriptions s join organizations o on o.id=s.org_id where s.status='active' and not o.is_test group by s.plan_code`),
    q(`select to_char(m, 'YYYY-MM') ym, coalesce((select sum(p.amount_cents) from payments p left join organizations o on o.id=p.org_id
          where p.status='approved' and not coalesce(o.is_test,false) and date_trunc('month', p.created_at at time zone 'America/Sao_Paulo') = m),0)::bigint total
        from generate_series(date_trunc('month', now() at time zone 'America/Sao_Paulo') - interval '11 months', date_trunc('month', now() at time zone 'America/Sao_Paulo'), interval '1 month') m order by m`),
    one(`select
      (select count(*) from tasks t join organizations o on o.id=t.org_id where not o.is_test and t.created_at > now()-interval '30 days')::int tasks,
      (select count(*) from events e join organizations o on o.id=e.org_id where not o.is_test and e.created_at > now()-interval '30 days')::int events,
      (select count(*) from messages m join organizations o on o.id=m.org_id where not o.is_test and m.created_at > now()-interval '30 days')::int messages,
      (select count(*) from activity_logs a left join organizations o on o.id=a.org_id where a.scope='auth' and a.action='login' and not coalesce(o.is_test,false) and a.created_at > now()-interval '7 days')::int logins_7d,
      (select count(*) from error_logs where created_at > now()-interval '24 hours')::int errors_24h`),
    one(`select round(avg(f.rating)::numeric,2) avg, count(*)::int n from feedback f left join organizations o on o.id=f.org_id where not coalesce(o.is_test,false)`),
  ]);
  return { k, orders, plans, monthly, usage, fb };
}
