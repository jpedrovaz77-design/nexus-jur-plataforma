'use client';
import { useFormState } from 'react-dom';
import { Submit } from '@/components/ui';
export default function SetupForm({ action }) {
  const [st, run] = useFormState(action, null);
  return (
    <form action={run}>
      {st && !st.ok && <div className="alert err">{st.error}</div>}
      {st?.ok && <div className="alert ok">{st.msg}<pre className="tiny" style={{ whiteSpace: 'pre-wrap', margin: '8px 0 0' }}>{JSON.stringify(st.report, null, 2)}</pre></div>}
      <div className="field"><label htmlFor="token">Código de inicialização (SETUP_TOKEN)</label><input id="token" name="token" type="password" autoComplete="off" required /></div>
      <Submit className="btn full" pendingText="Inicializando...">Inicializar / atualizar banco</Submit>
    </form>
  );
}
