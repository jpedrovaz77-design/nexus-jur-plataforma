import Shell from '@/components/Shell';
import { requireClient } from '@/lib/guard';
import { MODULES, PLAN_NAMES, canUse } from '@/lib/plans';
import { logout } from '../(auth)/actions';
export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }) {
  const s = await requireClient();
  const nav = MODULES.map((m) => {
    const allowed = canUse(s.plan, m.key);
    const href = m.key === 'painel' ? '/app' : m.status === 'soon' ? '/app/m/' + m.key : '/app/' + m.key;
    return { href, label: m.label, group: m.group, locked: !allowed, tag: !allowed ? 'bloqueado' : m.status === 'soon' ? 'em breve' : null };
  });
  const badge = s.plan
    ? <span>{PLAN_NAMES[s.plan]}{s.org_is_test ? ' · teste interno' : ''}</span>
    : <span>Sem plano ativo</span>;
  return <Shell nav={nav} org={s.org_name} user={{ name: s.name, title: s.title, email: s.email }} badge={badge} logout={logout}>{children}</Shell>;
}
