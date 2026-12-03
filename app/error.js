'use client';
export default function Error({ reset }) {
  return <main className="auth"><div className="box"><div className="card" style={{ textAlign: 'center' }}><h1>Algo deu errado</h1><p className="muted">O erro foi registrado. Tente novamente.</p><button className="btn" onClick={() => reset()}>Tentar de novo</button></div></div></main>;
}
