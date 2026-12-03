import { checkHealth } from '@/lib/health';
import { json } from '@/lib/http';
export const dynamic = 'force-dynamic';
// Para monitor externo (ex.: UptimeRobot gratuito). Não expõe dados sensíveis.
export async function GET() {
  const h = await checkHealth();
  return json({ status: h.status, db: h.db.ok, time: h.time }, h.db.ok ? 200 : 503);
}
