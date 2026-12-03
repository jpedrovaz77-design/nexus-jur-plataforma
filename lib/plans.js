// Catálogo de módulos da plataforma e o plano mínimo de cada um.
// status 'ready' = funcionando com banco de dados; 'soon' = ainda não implementado (a tela diz isso claramente).
export const MODULES = [
  { key: 'painel',      label: 'Painel',                 group: 'Início',      min: 'office',     status: 'ready' },
  { key: 'tarefas',     label: 'Tarefas',                group: 'Trabalho',    min: 'office',     status: 'ready' },
  { key: 'calendario',  label: 'Calendário e prazos',    group: 'Trabalho',    min: 'office',     status: 'ready' },
  { key: 'chat',        label: 'Conversas',              group: 'Trabalho',    min: 'office',     status: 'ready' },
  { key: 'historico',   label: 'Histórico',              group: 'Trabalho',    min: 'office',     status: 'ready' },
  { key: 'processos',   label: 'Processos e clientes',   group: 'Jurídico',    min: 'office',     status: 'soon' },
  { key: 'biblioteca',  label: 'Biblioteca de modelos',  group: 'Jurídico',    min: 'office',     status: 'soon' },
  { key: 'ausencias',   label: 'Férias e ausências',     group: 'Pessoas',     min: 'office',     status: 'soon' },
  { key: 'ia',          label: 'Nexus IA',               group: 'Jurídico',    min: 'office',     status: 'soon' },
  { key: 'ponto',       label: 'Ponto e banco de horas', group: 'Pessoas',     min: 'business',   status: 'soon' },
  { key: 'financeiro',  label: 'Central Financeira',     group: 'Gestão',      min: 'business',   status: 'soon' },
  { key: 'portal',      label: 'Portal do cliente',      group: 'Gestão',      min: 'business',   status: 'soon' },
  { key: 'automacoes',  label: 'Automações',             group: 'Gestão',      min: 'business',   status: 'soon' },
  { key: 'relatorios',  label: 'Relatórios avançados',   group: 'Gestão',      min: 'business',   status: 'soon' },
  { key: 'integracoes', label: 'Integrações',            group: 'Gestão',      min: 'enterprise', status: 'soon' },
  { key: 'equipe',      label: 'Equipe e acessos',       group: 'Conta',       min: 'office',     status: 'ready' },
  { key: 'assinatura',  label: 'Assinatura',             group: 'Conta',       min: null,         status: 'ready' },
  { key: 'avaliar',     label: 'Avaliar a plataforma',   group: 'Conta',       min: null,         status: 'ready' },
];
const RANK = { office: 1, business: 2, enterprise: 3 };
export const PLAN_NAMES = { office: 'Nexus Office', business: 'Nexus Business', enterprise: 'Nexus Enterprise' };
export function featuresFor(plan) {
  return MODULES.filter((m) => !m.min || (plan && RANK[plan] >= RANK[m.min])).map((m) => m.key);
}
export function moduleByKey(k) { return MODULES.find((m) => m.key === k); }
export function canUse(plan, key) {
  const m = moduleByKey(key);
  if (!m) return false;
  if (!m.min) return true;
  return !!plan && RANK[plan] >= RANK[m.min];
}
