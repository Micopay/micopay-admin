import { useState, type FormEvent } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api, apiMode } from '../api';
import { pendingSections } from '../api/client';
import { useAsync, useNetwork, useWithNetwork } from '../lib/hooks';
import { Segmented } from './ui';

export function Layout() {
  const [network, setNetwork] = useNetwork();
  const withNet = useWithNetwork();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const me = useAsync(() => api.me(), []);
  const cases = useAsync(() => api.listCases({ network }), [network]);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) navigate(withNet(`/buscar?q=${encodeURIComponent(q.trim())}`));
  };

  const soon = (section: string) =>
    apiMode === 'http' && pendingSections.has(section) ? <span className="soon">pronto</span> : null;

  const pending = cases.status === 'ok' ? cases.data.items.length : null;

  return (
    <div className={`shell ${network === 'testnet' ? 'is-testnet' : ''}`}>
      <aside className="side">
        <div className="logo">MicoPay</div>
        <nav aria-label="Principal">
          <NavLink to={withNet('/personas')}>Personas{soon('personas')}</NavLink>
          <NavLink to={withNet('/operaciones')}>Operaciones</NavLink>
          <NavLink to={withNet('/por-atender')}>
            Por atender {pending ? <span className="badge">{pending}</span> : null}{soon('por-atender')}
          </NavLink>
          <NavLink to={withNet('/agentes')}>Agentes</NavLink>
          <NavLink to={withNet('/actividad')}>Actividad{soon('actividad')}</NavLink>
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
          <Segmented
            label="Red"
            value={network}
            onChange={setNetwork}
            options={[
              { value: 'public', label: 'Mainnet' },
              { value: 'testnet', label: 'Testnet' },
            ]}
          />
          <div className="me">
            <span className="avatar" aria-hidden="true">
              {me.status === 'ok' ? me.data.name[0] : '·'}
            </span>
            {me.status === 'ok' ? me.data.name : me.status === 'error' ? 'Sin sesión' : '…'}
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
