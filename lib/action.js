import { UserError } from './guard';
import { logError } from './log';

// Envolve uma server action: devolve {ok,msg} ou {ok:false,error} e registra falhas inesperadas.
export function safe(name, fn) {
  return async (prev, formData) => {
    try {
      const r = await fn(formData, prev);
      return { ok: true, at: Date.now(), ...(r || {}) };
    } catch (e) {
      if (e && typeof e.digest === 'string' && (e.digest.startsWith('NEXT_REDIRECT') || e.digest.startsWith('NEXT_NOT_FOUND'))) throw e;
      if (e instanceof UserError) return { ok: false, error: e.message, at: Date.now() };
      if (e && e.issues) return { ok: false, error: e.issues[0]?.message || 'Dados inválidos.', at: Date.now() };
      await logError('action:' + name, e);
      return { ok: false, error: 'Não foi possível concluir agora. Tente novamente em instantes.', at: Date.now() };
    }
  };
}
export const form = (fd) => Object.fromEntries([...fd.entries()].filter(([k]) => !k.startsWith('$ACTION')));
