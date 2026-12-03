'use client';
import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';

// Estrutura visual do app (menu lateral + barra superior de vidro), igual à demonstração do site.
export default function Shell({ nav, org, user, badge, logout, children, base = '/app' }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  const groups = [];
  for (const n of nav) { let g = groups.find((x) => x.name === n.group); if (!g) groups.push((g = { name: n.group, items: [] })); g.items.push(n); }
  const initials = (user.name || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div className={'shell' + (open ? ' open' : '')}>
      <aside className="side" aria-label="Menu">
        <a className="brand" href={base}><span className="lg">NJ</span>nexus jur</a>
        {org && <div className="org"><b>{org}</b>{badge}</div>}
        {groups.map((g) => (
          <div key={g.name}>
            <div className="grp">{g.name}</div>
            {g.items.map((n) => {
              const on = n.href === base ? path === base : path.startsWith(n.href);
              return (
                <a key={n.href} href={n.href} className={'it' + (on ? ' on' : '') + (n.locked ? ' lock' : '')} aria-current={on ? 'page' : undefined}>
                  <span>{n.label}</span>{n.tag && <span className="tag">{n.tag}</span>}
                </a>
              );
            })}
          </div>
        ))}
      </aside>
      <div className="scrim" onClick={() => setOpen(false)} />
      <div className="main">
        <header className="top">
          <div className="row">
            <button className="btn ghost mbtn" onClick={() => setOpen(true)} aria-label="Abrir menu">☰</button>
            <a className="brand mbtn" href={base} style={{ fontSize: ".95rem" }}><span className="lg" style={{ width: 28, height: 28, fontSize: ".75rem" }}>NJ</span></a>
          </div>
          <div className="who">
            <div className="hide-m" style={{ textAlign: 'right' }}><b>{user.name}</b><div className="tiny muted">{user.title || user.email}</div></div>
            <div className="av" aria-hidden="true">{initials}</div>
            <a className="btn ghost sm" href={base + '/conta'}>Conta</a>
            <form action={logout}><button className="btn sec sm">Sair</button></form>
          </div>
        </header>
        <div className="page">{children}</div>
      </div>
    </div>
  );
}
