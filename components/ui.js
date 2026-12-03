'use client';
import { useEffect, useRef } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { useRouter } from 'next/navigation';

export function Submit({ children, className = 'btn', pendingText }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending} aria-busy={pending}>
      {pending ? <><span className="spin" /> {pendingText || 'Salvando...'}</> : children}
    </button>
  );
}

// Formulário ligado a uma server action: mostra carregando, erro e sucesso; limpa e atualiza a tela ao concluir.
export function Form({ action, children, className, reset = true, okMsg, onOk, refresh = true }) {
  const [state, run] = useFormState(action, null);
  const ref = useRef(null);
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) {
      if (reset) ref.current?.reset();
      if (refresh) router.refresh();
      onOk && onOk(state);
    }
  }, [state]); // eslint-disable-line
  return (
    <form ref={ref} action={run} className={className}>
      {state && !state.ok && <div className="alert err" role="alert">{state.error}</div>}
      {state?.ok && (state.msg || okMsg) && <div className="alert ok" role="status">{state.msg || okMsg}</div>}
      {typeof children === 'function' ? children(state) : children}
    </form>
  );
}

export function Copy({ value }) {
  return (
    <div className="copy">
      <input readOnly value={value} onFocus={(e) => e.target.select()} />
      <button type="button" className="btn sec sm" onClick={(e) => { navigator.clipboard?.writeText(value); e.currentTarget.textContent = 'Copiado'; }}>Copiar</button>
    </div>
  );
}

// Recarrega os dados do servidor de tempos em tempos (ex.: aguardando confirmação de pagamento)
export function AutoRefresh({ every = 3000, max = 40 }) {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const id = setInterval(() => { if (++n > max) return clearInterval(id); router.refresh(); }, every);
    return () => clearInterval(id);
  }, []); // eslint-disable-line
  return null;
}
