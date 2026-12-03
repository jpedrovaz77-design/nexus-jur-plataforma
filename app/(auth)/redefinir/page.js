import { Form, Submit } from '@/components/ui';
import { resetPassword } from '../actions';
export const metadata = { title: 'Nova senha' };
export default function Redefinir({ searchParams }) {
  const token = String(searchParams.token || '');
  return (
    <div className="card">
      <h1>Criar nova senha</h1>
      {!token ? <div className="alert err">Link inválido. Peça um novo em <a href="/recuperar">Esqueci minha senha</a>.</div> : (
        <Form action={resetPassword} reset={false} refresh={false}>
          <input type="hidden" name="token" value={token} />
          <div className="field"><label htmlFor="password">Nova senha</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} /><p className="tiny muted" style={{ marginTop: 4 }}>Mínimo de 10 caracteres, com letras e números. Ao salvar, outras sessões abertas são encerradas.</p></div>
          <Submit className="btn full">Salvar nova senha</Submit>
        </Form>
      )}
    </div>
  );
}
