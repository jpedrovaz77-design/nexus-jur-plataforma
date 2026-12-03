import { Form, Submit } from '@/components/ui';
import { forgot } from '../actions';
export const metadata = { title: 'Recuperar senha' };
export default function Recuperar() {
  return (
    <div className="card">
      <h1>Recuperar senha</h1>
      <p className="muted small">Informe o e-mail da sua conta. Enviaremos um link para criar uma nova senha.</p>
      <Form action={forgot} refresh={false}>
        <div className="field"><label htmlFor="email">E-mail</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
        <Submit className="btn full" pendingText="Enviando...">Enviar link</Submit>
      </Form>
      <p className="small" style={{ marginTop: 14 }}><a href="/login">Voltar para o login</a></p>
    </div>
  );
}
