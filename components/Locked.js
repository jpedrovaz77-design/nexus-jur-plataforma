import { PLAN_NAMES, moduleByKey } from '@/lib/plans';
export default function Locked({ moduleKey, plan }) {
  const m = moduleByKey(moduleKey);
  return (
    <div className="card" style={{ maxWidth: 620 }}>
      <span className="badge warn">Não incluído no plano atual</span>
      <h1 style={{ marginTop: 10 }}>{m?.label}</h1>
      <p className="muted">{plan ? <>Seu escritório está no <b>{PLAN_NAMES[plan]}</b>. </> : <>Seu escritório ainda não tem um plano ativo. </>}
        Este módulo faz parte do <b>{PLAN_NAMES[m?.min] || 'plano superior'}</b> ou superior.</p>
      <a className="btn" href="/app/assinatura">Ver planos</a>
    </div>
  );
}
