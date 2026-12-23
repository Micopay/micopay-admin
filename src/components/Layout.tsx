import { useState, type FormEvent } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api, apiMode } from '../api';
import { pendingSections } from '../api/client';
import { networkLabel } from '../lib/format';
import { SessionContext, useAsync } from '../lib/hooks';
import { Segmented } from './ui';

const CONSOLE_BY_NETWORK = {
  public: 'https://admin.micopay.com.mx/',
  testnet: 'https://admin-testnet.micopay.com.mx/',
} as const;

export function Layout() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  // T7: la red de la consola la dice el backend en /me; sin /me no hay pantallas.
  const me = useAsync(() => api.me(), []);
  const network = me.status === 'ok' ? me.data.network : null;
  const cases = useAsync(() => (network ? api.listCases({ network }) : Promise.resolve(null)), [network]);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) navigate(`/buscar?q=${encodeURIComponent(q.trim())}`);
  };

  const soon = (section: string) =>
    apiMode === 'http' && pendingSections.has(section) ? <span className="soon">pronto</span> : null;

  const pending = cases.status === 'ok' && cases.data ? cases.data.items.length : null;

  return (
    <div className={`shell ${network === 'testnet' ? 'is-testnet' : ''}`}>
      <aside className="side">
        <div className="logo">MicoPay</div>
        <nav aria-label="Principal">
          <NavLink to="/personas">Personas{soon('personas')}</NavLink>
          <NavLink to="/operaciones">Operaciones</NavLink>
          <NavLink to="/por-atender">
            Por atender {pending ? <span className="badge">{pending}</span> : null}{soon('por-atender')}
          </NavLink>
          <NavLink to="/agentes">Agentes</NavLink>
          <NavLink to="/actividad">Actividad{soon('actividad')}</NavLink>
        </nav>
        {apiMode === 'mock' && <p className="mock-note">Datos sintéticos</p>}
      </aside>
      <div className="main">
        {network === 'testnet' && <div className="testnet-band">Estás viendo TESTNET: operaciones de prueba, sin dinero real</div>}
        <header className="top">
          <form className="search" onSubmit={onSearch} role="search">
            <input
              aria-label="Buscar"
              placeholder="Buscar por nombre, usuario, teléfono, wallet u operación"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </form>
          {network && (
            <Segmented
              label="Red"
              value={network}
              onChange={(next) => {
                // Cada red tiene su consola y su backend: cambiar de red es ir
                // al inicio de la otra, sin arrastrar búsquedas ni IDs.
                if (next !== network) window.location.assign(CONSOLE_BY_NETWORK[next]);
              }}
              options={[
                { value: 'public', label: networkLabel('public') },
                { value: 'testnet', label: networkLabel('testnet') },
              ]}
            />
          )}
          <div className="me">
            <span className="avatar" aria-hidden="true">
              {me.status === 'ok' ? me.data.name[0] : '·'}
            </span>
            {me.status === 'ok' ? me.data.name : me.status === 'error' ? 'Sin sesión' : '…'}
            {/* Cloudflare Access cierra la sesión en /cdn-cgi/access/logout del
                propio dominio; la siguiente visita vuelve a pedir el inicio. */}
            {apiMode === 'http' && (
              <a className="logout" href="/cdn-cgi/access/logout">
                Cerrar sesión
              </a>
            )}
          </div>
        </header>
        <main className="content">
          {me.status === 'ok' ? (
            <SessionContext.Provider value={me.data}>
              <Outlet />
            </SessionContext.Provider>
          ) : me.status === 'error' ? (
            <p className="pad error">No se pudo abrir tu sesión: {me.error.message}</p>
          ) : (
            <p className="pad muted">Cargando…</p>
          )}
        </main>
      </div>
    </div>
  );
}
