import Brand from '@/components/Brand';
import SetupForm from './SetupForm';
import { runSetup } from './actions';
export const metadata = { title: 'Inicialização', robots: { index: false } };
export const dynamic = 'force-dynamic';
export default function Setup() {
  return (
    <main className="auth"><div className="box"><div style={{ marginBottom: 18 }}><Brand /></div>
      <div className="card"><h1>Inicialização do sistema</h1>
        <p className="small muted">Cria as tabelas, os planos, a conta administrativa e a conta de teste Enterprise a partir das variáveis de ambiente do servidor. Pode ser executado de novo com segurança (não altera senhas existentes).</p>
        <SetupForm action={runSetup} />
      </div></div></main>
  );
}
