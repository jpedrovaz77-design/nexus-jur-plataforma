import { redirect, notFound } from 'next/navigation';
import { getSession } from './auth';
import { canUse } from './plans';

// Erro mostrado ao usuário (mensagem segura, sem detalhes internos)
export class UserError extends Error {}

// Páginas do cliente: exige login; administradores vão para /admin.
export async function requireClient() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (s.role === 'admin') redirect('/admin');
  return s;
}
// Páginas administrativas: sem sessão de admin, a rota simplesmente não existe (404).
export async function requireAdmin() {
  const s = await getSession();
  if (!s || s.role !== 'admin') notFound();
  return s;
}
// Ações (server actions / API): mesma checagem, mas lançando erro em vez de redirecionar.
export async function actionClient(moduleKey) {
  const s = await getSession();
  if (!s) throw new UserError('Sua sessão expirou. Entre novamente.');
  if (s.role !== 'client') throw new UserError('Ação disponível apenas para contas de escritório.');
  if (moduleKey && !canUse(s.plan, moduleKey)) throw new UserError('Este módulo não está incluído no plano atual do escritório.');
  return s;
}
export async function actionAdmin() {
  const s = await getSession();
  if (!s || s.role !== 'admin') throw new UserError('Acesso negado.');
  return s;
}
export function isLawyer(s) {
  return s.org_role === 'owner' || /advog|s[óo]ci/i.test(s.title || '');
}
