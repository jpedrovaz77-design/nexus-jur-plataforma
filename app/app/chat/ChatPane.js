'use client';
import { useEffect, useRef, useState } from 'react';
// Conversa: busca mensagens novas a cada 4s (sem serviço de tempo real pago) e envia pela API.
export default function ChatPane({ c, title }) {
  const [msgs, setMsgs] = useState([]); const [me, setMe] = useState(null);
  const [text, setText] = useState(''); const [err, setErr] = useState(''); const [loading, setLoading] = useState(true); const [sending, setSending] = useState(false);
  const box = useRef(null); const last = useRef(null);
  const add = (list) => setMsgs((old) => { const ids = new Set(old.map((m) => m.id)); const n = [...old, ...list.filter((m) => !ids.has(m.id))]; if (n.length) last.current = n[n.length - 1].created_at; return n; });
  async function load() {
    try {
      const r = await fetch(`/api/chat?c=${c}${last.current ? '&after=' + encodeURIComponent(last.current) : ''}`, { cache: 'no-store' });
      const d = await r.json(); if (!r.ok) throw new Error(d.error);
      setMe(d.me); add(d.messages); setErr('');
    } catch (e) { setErr(e.message || 'Sem conexão. Tentando novamente...'); } finally { setLoading(false); }
  }
  useEffect(() => { setMsgs([]); last.current = null; setLoading(true); load(); const id = setInterval(load, 4000); return () => clearInterval(id); }, [c]); // eslint-disable-line
  useEffect(() => { box.current && (box.current.scrollTop = box.current.scrollHeight); }, [msgs.length]);
  async function send(e) {
    e.preventDefault(); const body = text.trim(); if (!body || sending) return;
    setSending(true);
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ c, body }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error);
      add([d.message]); setText(''); setErr('');
    } catch (e) { setErr(e.message || 'Mensagem não enviada.'); } finally { setSending(false); }
  }
  return (
    <div className="card pane">
      <h2>{title}</h2>
      {err && <div className="alert err">{err}</div>}
      <div className="msgs" ref={box}>
        {loading ? <div className="empty"><span className="spin" /> Carregando...</div> : !msgs.length ? <div className="empty">Nenhuma mensagem ainda. Diga olá!</div> :
          msgs.map((m) => <div key={m.id} className={'msg' + (m.user_id === me ? ' me' : '')}>{m.user_id !== me && <div className="tiny" style={{ fontWeight: 600 }}>{m.name}</div>}{m.body}<div className="meta">{new Date(m.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div></div>)}
      </div>
      <form onSubmit={send} className="row" style={{ marginTop: 10, flexWrap: 'nowrap' }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escreva uma mensagem" maxLength={4000} aria-label="Mensagem" />
        <button className="btn" disabled={sending || !text.trim()}>{sending ? <span className="spin" /> : 'Enviar'}</button>
      </form>
    </div>
  );
}
