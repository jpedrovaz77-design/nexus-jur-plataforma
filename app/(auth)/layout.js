import Brand from '@/components/Brand';
export default function AuthLayout({ children }) {
  return <main className="auth"><div className="box"><div style={{ marginBottom: 18 }}><Brand /></div>{children}<p className="tiny muted" style={{ textAlign: 'center', marginTop: 16 }}><a href="/">← Voltar ao site</a></p></div></main>;
}
