import { q } from '@/lib/db';
import { Form, Submit } from '@/components/ui';
import { dt } from '@/lib/format';
import { updateProfile, changePassword, logoutOthers } from '@/app/app/conta/actions';
export default async function AccountPage({ s }) {
  const sessions = await q('select created_at,last_seen_at,ip,user_agent from sessions where user_id=$1 and expires_at>now() order by last_seen_at desc limit 10', [s.id]);
  return (
    <>
      <div className="page-h"><h1>Minha conta</h1></div>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card"><h2>Dados</h2>
          <Form action={updateProfile} reset={false}>
            <div className="field"><label>E-mail</label><input value={s.email} disabled /></div>
            <div className="field"><label>Nome</label><input name="name" defaultValue={s.name} required minLength={2} /></div>
            {s.role === 'client' && <div className="field"><label>Função</label><input name="title" defaultValue={s.title || ''} maxLength={80} /></div>}
            <Submit>Salvar</Submit>
          </Form>
        </div>
        <div className="card"><h2>Alterar senha</h2>
          <Form action={changePassword}>
            <div className="field"><label>Senha atual</label><input type="password" name="current" autoComplete="current-password" required /></div>
            <div className="field"><label>Nova senha</label><input type="password" name="password" autoComplete="new-password" required minLength={10} /></div>
            <Submit>Alterar senha</Submit>
          </Form>
        </div>
        <div className="card"><h2>Sessões ativas</h2>
          <table><tbody>{sessions.map((x, i) => <tr key={i}><td className="small">{(x.user_agent || '').slice(0, 60) || 'Navegador'}<div className="tiny muted">IP {x.ip}</div></td><td className="tiny muted">{dt(x.last_seen_at)}</td></tr>)}</tbody></table>
          <Form action={logoutOthers} reset={false}><div style={{ marginTop: 10 }}><Submit className="btn sec sm" pendingText="Encerrando...">Encerrar as outras sessões</Submit></div></Form>
        </div>
      </div>
    </>
  );
}
