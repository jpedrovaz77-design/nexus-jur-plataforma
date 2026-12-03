import { requireAdmin } from '@/lib/guard';
import { q, one } from '@/lib/db';
import { checkHealth } from '@/lib/health';
import { dt } from '@/lib/format';
export const metadata = { title: 'Disponibilidade' };
const Row = ({ ok, warn, name, text }) => <tr><td><span className={'dot ' + (ok ? 'ok' : warn ? 'warn' : 'err')} />{name}</td><td className="small">{text}</td></tr>;
export default async function Sistema() {
  await requireAdmin();
  const h = await checkHealth();
  const [wh, err, mig, sess] = await Promise.all([
    one("select max(received_at) last, count(*) filter (where error is not null and received_at > now()-interval '24 hours')::int fails from webhook_events"),
    one("select count(*)::int n, max(created_at) last from error_logs where created_at > now()-interval '24 hours'"),
    q('select version, applied_at from schema_migrations order by version'),
    one("select count(*)::int n from sessions where last_seen_at > now()-interval '15 minutes'"),
  ]);
  return (
    <>
      <div className="page-h"><div><h1>Disponibilidade dos serviços</h1><p className="muted small" style={{ margin: 0 }}>Verificado agora: {dt(h.time)}</p></div><a className="btn sec" href="/admin/sistema">Verificar de novo</a></div>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card"><table><tbody>
          <Row ok={h.db.ok} name="Banco de dados" text={h.db.ok ? `respondendo em ${h.db.ms} ms` : 'sem resposta'} />
          <Row ok={h.stripe} name="Pagamentos (Stripe)" text={h.stripe ? 'chave configurada' + (process.env.STRIPE_SECRET_KEY?.startsWith('sk_test') ? ' (modo de teste)' : '') : 'integração não configurada'} />
          <Row ok={h.webhook && !wh.fails} warn={h.webhook} name="Webhook do Stripe" text={!h.webhook ? 'segredo não configurado' : `último evento: ${wh.last ? dt(wh.last) : 'nenhum ainda'}${wh.fails ? ` · ${wh.fails} falha(s) em 24h` : ''}`} />
          <Row ok={h.mail} warn name="E-mail (Resend)" text={h.mail ? 'configurado' : 'não configurado: links de senha/convite são exibidos para copiar'} />
          <Row ok={!err.n} warn={err.n < 10} name="Erros (24h)" text={err.n ? `${err.n} erro(s), último ${dt(err.last)}` : 'nenhum'} />
          <Row ok name="Sessões ativas (15 min)" text={String(sess.n)} />
        </tbody></table></div>
        <div className="card"><h2>Monitoramento contínuo</h2>
          <p className="small">O endereço <code>/api/health</code> responde 200 quando tudo está no ar e 503 quando o banco não responde. Cadastre-o em um monitor gratuito (ex.: UptimeRobot) para receber alerta por e-mail.</p>
          <h3>Migrações aplicadas</h3>
          <table><tbody>{mig.map((m) => <tr key={m.version}><td className="small">{m.version}</td><td className="tiny muted">{dt(m.applied_at)}</td></tr>)}</tbody></table>
        </div>
      </div>
    </>
  );
}
