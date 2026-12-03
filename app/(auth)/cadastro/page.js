import { Form, Submit } from '@/components/ui';
import { signup } from '../actions';
export const metadata = { title: 'Criar conta' };
const NOMES = { office: 'Nexus Office', business: 'Nexus Business', enterprise: 'Nexus Enterprise' };
export default function Cadastro({ searchParams }) {
  const plano = NOMES[searchParams.plano] ? searchParams.plano : '';
  return (
    <div className="card">
      <h1>Criar conta do escritório</h1>
      <p className="muted small">{plano ? <>Plano escolhido: <b>{NOMES[plano]}</b>. Depois do cadastro você conclui o pagamento.</> : 'Cadastre o escritório e escolha o plano em seguida.'}</p>
      <Form action={signup} reset={false} refresh={false}>
        <input type="hidden" name="plano" value={plano} />
        <div className="field"><label htmlFor="name">Seu nome</label><input id="name" name="name" autoComplete="name" required minLength={2} /></div>
        <div className="field"><label htmlFor="org">Nome do escritório</label><input id="org" name="org" autoComplete="organization" required minLength={2} /></div>
        <div className="field"><label htmlFor="email">E-mail profissional</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
        <div className="field"><label htmlFor="password">Senha</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} /><p className="tiny muted" style={{ marginTop: 4 }}>Mínimo de 10 caracteres, com letras e números.</p></div>
        <label className="row small" style={{ fontWeight: 400, marginBottom: 14 }}><input type="checkbox" name="terms" required /> Li e aceito os termos de uso e a política de privacidade.</label>
        <Submit className="btn full" pendingText="Criando conta...">Criar conta</Submit>
      </Form>
      <p className="small" style={{ marginTop: 14 }}>Já tem conta? <a href="/login">Entrar</a></p>
    </div>
  );
}
