export const brl = (c) => (c == null ? 'Sob consulta' : (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const TZ = 'America/Sao_Paulo';
export const dt = (d) => (d ? new Date(d).toLocaleString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
export const dday = (d) => (d ? new Date(d).toLocaleDateString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');
export const STATUS_PT = { todo: 'A fazer', doing: 'Em andamento', review: 'Em revisão', done: 'Concluída', pending: 'Pendente', approved: 'Aprovado', canceled: 'Cancelado', refunded: 'Reembolsado', failed: 'Falhou', active: 'Ativa', past_due: 'Pagamento atrasado' };
export const EVENT_PT = { audiencia: 'Audiência', prazo: 'Prazo', reuniao: 'Reunião', outro: 'Outro' };
