import { logError } from './log';
// Envio de e-mail pelo Resend (plano gratuito). Sem RESEND_API_KEY, informa que não está configurado.
export const mailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
export async function sendMail({ to, subject, html }) {
  if (!mailConfigured()) {
    if (process.env.NODE_ENV !== 'production') console.log(`\n[mail não configurado] Para: ${to}\nAssunto: ${subject}\n${html.replace(/<[^>]+>/g, ' ')}\n`);
    return { sent: false, reason: 'not_configured' };
  }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, html }),
    });
    if (!r.ok) throw new Error('Resend respondeu ' + r.status + ': ' + (await r.text()).slice(0, 300));
    return { sent: true };
  } catch (e) { await logError('mail', e, { to_domain: String(to).split('@')[1] }); return { sent: false, reason: 'error' }; }
}
export const appUrl = () => (process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : 'http://localhost:3000')).replace(/\/$/, '');
export function mailLayout(title, body, cta, url) {
  return `<div style="font-family:Montserrat,Arial,sans-serif;max-width:520px;margin:auto;color:#28242A">
  <h2 style="color:#4A1028">${title}</h2><p>${body}</p>
  <p><a href="${url}" style="display:inline-block;background:#4A1028;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none">${cta}</a></p>
  <p style="font-size:12px;color:#777">Se você não pediu isso, ignore este e-mail.</p></div>`;
}
