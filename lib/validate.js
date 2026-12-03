import { z } from 'zod';
const t = (min, max, label) => z.string({ required_error: label + ' é obrigatório.' }).trim().min(min, `${label}: mínimo de ${min} caracteres.`).max(max, `${label}: máximo de ${max} caracteres.`);
export const email = z.string().trim().toLowerCase().email('Informe um e-mail válido.').max(160);
export const password = z.string().min(10, 'A senha precisa de pelo menos 10 caracteres.').max(200)
  .refine((v) => /[a-zA-Z]/.test(v) && /[0-9]/.test(v), 'Use letras e números na senha.');
export const optional = (max) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));
export const uuid = z.string().uuid('Registro inválido.');

export const S = {
  login: z.object({ email, password: z.string().min(1, 'Informe a senha.').max(200), next: z.string().optional() }),
  signup: z.object({ name: t(2, 120, 'Nome'), org: t(2, 160, 'Nome do escritório'), email, password, terms: z.literal('on', { errorMap: () => ({ message: 'Aceite os termos para continuar.' }) }), plano: z.string().optional() }),
  forgot: z.object({ email }),
  reset: z.object({ token: z.string().min(20).max(200), password }),
  task: z.object({
    title: t(2, 200, 'Título'), description: optional(5000),
    priority: z.enum(['baixa', 'normal', 'alta']).default('normal'),
    status: z.enum(['todo', 'doing', 'review', 'done']).default('todo'),
    due_date: z.string().optional().transform((v) => v || null).refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Data inválida.'),
    process_number: z.string().trim().max(30).optional().transform((v) => v || null).refine((v) => !v || /^[0-9.\-/]{1,30}$/.test(v), 'Número de processo: use apenas números, pontos, traços e barras.'),
    assignee_id: z.string().optional().transform((v) => v || null).refine((v) => !v || /^[0-9a-f-]{36}$/.test(v), 'Responsável inválido.'),
  }),
  event: z.object({
    title: t(2, 200, 'Título'), type: z.enum(['audiencia', 'prazo', 'reuniao', 'outro']),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.'), time: z.string().regex(/^\d{2}:\d{2}$/, 'Horário inválido.').default('09:00'),
    location: optional(200), notes: optional(2000),
  }),
  member: z.object({ name: t(2, 120, 'Nome'), email, title: optional(80) }),
  feedback: z.object({ rating: z.coerce.number().int().min(1, 'Escolha de 1 a 5 estrelas.').max(5), comment: optional(2000) }),
  message: z.object({ body: t(1, 4000, 'Mensagem') }),
};
