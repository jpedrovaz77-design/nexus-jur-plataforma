import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { Form, Submit } from '@/components/ui';
import { login } from '../actions';
export const metadata = { title: 'Entrar' };
export const dynamic = 'force-dynamic';
export default async function Login({ searchParams }) {
  const s = await getSession();
  if (s) redirect(s.role === 'admin' ? '/admin' : '/app');
  return (
    <div className="card">
      <h1>Entrar</h1>
      <p className="muted small">Acesse a plataforma do seu escritório.</p>
      {searchParams.ok === 'senha' && <div className="alert ok">Senha alterada. Entre com a nova senha.</div>}
      <Form action={login} reset={false} refresh={false}>
        <input type="hidden" name="next" value={searchParams.next || ''} />
        <div className="field"><label htmlFor="email">E-mail</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
        <div className="field"><label htmlFor="password">Senha</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
        <Submit className="btn full" pendingText="Entrando...">Entrar</Submit>
      </Form>
      <div className="row between small" style={{ marginTop: 14 }}>
        <a href="/recuperar">Esqueci minha senha</a>
        <a href="/cadastro">Criar conta do escritório</a>
      </div>
    </div>
  );
}
