import { requireClient } from '@/lib/guard';
import { canUse } from '@/lib/plans';
import { q, one } from '@/lib/db';
import Locked from '@/components/Locked';
import { dt } from '@/lib/format';
import LinkForm from './LinkForm';
import { addMember, toggleMember, memberLink } from './actions';
export const metadata = { title: 'Equipe' };
export default async function Equipe() {
  const s = await requireClient();
  if (!canUse(s.plan, 'equipe')) return <Locked moduleKey="equipe" plan={s.plan} />;
  const [team, lim] = await Promise.all([
    q('select id,name,email,title,org_role,active,last_login_at from users where org_id=$1 order by active desc, org_role, name', [s.org_id]),
    one('select max_users from plans where code=$1', [s.plan]),
  ]);
  const active = team.filter((u) => u.active).length;
  const isOwner = s.org_role === 'owner';
  return (
    <>
      <div className="page-h"><div><h1>Equipe e acessos</h1><p className="muted small" style={{ margin: 0 }}>{active} de {lim?.max_users || 'ilimitados'} usuários ativos no plano</p></div></div>
      {lim?.max_users && <div className="meter" style={{ marginBottom: 16, maxWidth: 420 }}><i style={{ width: Math.min(100, (active / lim.max_users) * 100) + '%' }} /></div>}
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card"><div className="tablewrap"><table><thead><tr><th>Pessoa</th><th>Último acesso</th><th></th></tr></thead><tbody>
          {team.map((u) => (
            <tr key={u.id}><td><b>{u.name}</b> {u.org_role === 'owner' && <span className="badge">responsável</span>} {!u.active && <span className="badge gray">desativado</span>}<div className="tiny muted">{u.title || '—'} · {u.email}</div></td>
              <td className="small">{u.last_login_at ? dt(u.last_login_at) : 'nunca entrou'}</td>
              <td>{isOwner && u.id !== s.id && <div className="stack" style={{ gap: 6 }}>
                <LinkForm action={toggleMember} label={u.active ? 'Desativar' : 'Reativar'} className={u.active ? 'btn danger sm' : 'btn sec sm'}><input type="hidden" name="id" value={u.id} /></LinkForm>
                {u.active && <LinkForm action={memberLink} label="Link de senha" className="btn ghost sm" pendingText="Gerando..."><input type="hidden" name="id" value={u.id} /></LinkForm>}
              </div>}</td></tr>
          ))}
        </tbody></table></div></div>
        {isOwner ? (
          <div className="card"><h2>Adicionar pessoa</h2>
            <LinkForm action={addMember} label="Adicionar e gerar convite" pendingText="Adicionando...">
              <div className="field"><label>Nome</label><input name="name" required minLength={2} /></div>
              <div className="field"><label>E-mail</label><input name="email" type="email" required /></div>
              <div className="field"><label>Função</label><input name="title" placeholder="Advogado(a), estagiário(a), RH..." maxLength={80} /></div>
            </LinkForm>
            <p className="tiny muted" style={{ marginTop: 10 }}>A pessoa cria a própria senha pelo link do convite. Ninguém, nem você, conhece a senha dela.</p>
          </div>
        ) : <div className="card"><p className="muted">Somente o responsável pelo escritório adiciona ou remove pessoas.</p></div>}
      </div>
    </>
  );
}
