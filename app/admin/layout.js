import Shell from '@/components/Shell';
import { requireAdmin } from '@/lib/guard';
import { logout } from '../(auth)/actions';
export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };
const NAV = [
  { href: '/admin', label: 'Visão geral', group: 'Administração' },
  { href: '/admin/clientes', label: 'Clientes', group: 'Administração' },
  { href: '/admin/vendas', label: 'Vendas e pagamentos', group: 'Administração' },
  { href: '/admin/feedback', label: 'Satisfação', group: 'Administração' },
  { href: '/admin/logs', label: 'Logs e auditoria', group: 'Sistema' },
  { href: '/admin/sistema', label: 'Disponibilidade', group: 'Sistema' },
];
export default async function AdminLayout({ children }) {
  const s = await requireAdmin(); // sem sessão de administrador: 404 (a rota não depende de estar escondida)
  return <Shell base="/admin" nav={NAV} org="Painel administrativo" badge={<span>Acesso restrito</span>} user={{ name: s.name, title: 'Administrador', email: s.email }} logout={logout}>{children}</Shell>;
}
