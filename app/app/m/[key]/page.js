import { notFound } from 'next/navigation';
import { requireClient } from '@/lib/guard';
import { moduleByKey, canUse } from '@/lib/plans';
import Locked from '@/components/Locked';
export const metadata = { title: 'Módulo' };
// Módulos ainda não desenvolvidos: a tela diz claramente que não estão disponíveis (nada simulado).
export default async function Modulo({ params }) {
  const s = await requireClient();
  const m = moduleByKey(params.key);
  if (!m || m.status !== 'soon') notFound();
  if (!canUse(s.plan, m.key)) return <Locked moduleKey={m.key} plan={s.plan} />;
  return (
    <div className="card" style={{ maxWidth: 640 }}>
      <span className="badge warn">Em desenvolvimento</span>
      <h1 style={{ marginTop: 10 }}>{m.label}</h1>
      <p className="muted">Este módulo está incluído no seu plano, mas <b>ainda não está disponível</b> na plataforma. Nenhum dado é exibido aqui para não mostrar informações fictícias. Você será avisado quando ele for liberado.</p>
      <a className="btn sec" href="/app/avaliar">Contar o que você espera deste módulo</a>
    </div>
  );
}
