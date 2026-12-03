'use client';
import { useEffect } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Submit, Copy } from '@/components/ui';
// Formulário cuja resposta pode trazer um link (convite / nova senha) para copiar.
export default function LinkForm({ action, children, label, className = 'btn', pendingText }) {
  const [st, run] = useFormState(action, null);
  const router = useRouter();
  useEffect(() => { if (st?.ok) router.refresh(); }, [st]); // eslint-disable-line
  return (
    <form action={run}>
      {st && !st.ok && <div className="alert err">{st.error}</div>}
      {st?.ok && st.msg && <div className="alert ok">{st.msg}{st.link && <div style={{ marginTop: 8 }}><Copy value={st.link} /></div>}</div>}
      {children}
      <Submit className={className} pendingText={pendingText}>{label}</Submit>
    </form>
  );
}
