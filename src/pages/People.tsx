import { Link, useSearchParams } from 'react-router-dom';
import { api, type AccountState, type ProviderStatus, type UserSummary } from '../api';
import { Dot, Empty, Loader, Panel, TradeTable, type Tone } from '../components/ui';
import { Copy } from '../components/Copy';
import { fmtDate, short } from '../lib/format';
import { useAsync, useWithNetwork } from '../lib/hooks';

export function accountText(a: AccountState): { tone: Tone; text: string } {
  if (a.deleted) return { tone: 'muted', text: 'Cuenta borrada' };
  if (a.banned) return { tone: 'bad', text: 'Bloqueada' };
  if (a.suspended) return { tone: 'bad', text: 'Suspendida' };
  return { tone: 'ok', text: 'En orden' };
}

export const providerText: Record<ProviderStatus, string> = {
  none: 'Cliente',
  pending: 'Agente en alta',
  active: 'Agente',
  suspended: 'Agente suspendido',
};

/** El teléfono solo existe en claro si se guardó así; antes la app guardaba solo su huella. */
export function PhoneText({ phone, onFile }: { phone: string | null; onFile: boolean }) {
  if (phone) return <a href={`tel:${phone.replace(/\s/g, '')}`}>{phone}</a>;
  return <span className="muted">{onFile ? 'Solo huella' : 'No dio'}</span>;
}

function UserTable({ users }: { users: UserSummary[] }) {
  const withNet = useWithNetwork();
  if (users.length === 0) return <Empty>Ninguna persona coincide.</Empty>;
  return (
    <table className="table">
      <thead>
        <tr>
          <th>Persona</th>
          <th>Nombre real</th>
          <th>Teléfono</th>
          <th>Wallet</th>
          <th>Cuenta</th>
        </tr>
      </thead>
      <tbody>
        {users.map((u) => {
          const acc = accountText(u.account);
          return (
            <tr key={u.id}>
              <td>
                <Link to={withNet(`/personas/${u.id}`)} className="strong">
                  {u.displayName ?? `@${u.username}`}
                </Link>
                <small className="muted block">
                  {u.displayName ? `@${u.username} · ` : ''}
                  {providerText[u.providerStatus]} · {fmtDate(u.createdAt)}
                </small>
              </td>
              <td>{u.legalName ?? <span className="muted">Sin verificar</span>}</td>
              <td className="nowrap">
                <PhoneText phone={u.phone} onFile={u.phoneOnFile} />
              </td>
              <td className="nowrap">
                <span className="mono" title={u.stellarAddress}>{short(u.stellarAddress, 4)}</span> <Copy value={u.stellarAddress} />
              </td>
              <td>
                <span className="status">
                  <Dot tone={acc.tone} />
                  {acc.text}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function PeoplePage() {
  const users = useAsync(() => api.listUsers({}), []);
  return (
    <>
      <h1 className="title">Personas</h1>
      <Panel title="Directorio">
        <Loader state={users}>{(p) => <UserTable users={p.items} />}</Loader>
      </Panel>
    </>
  );
}

export function SearchPage() {
  const [params] = useSearchParams();
  const q = params.get('q') ?? '';
  const res = useAsync(() => api.search(q), [q]);
  return (
    <>
      <h1 className="title">Resultados para «{q}»</h1>
      <Loader state={res}>
        {(r) =>
          r.users.length === 0 && r.trades.length === 0 ? (
            <Empty>No hay personas ni operaciones con ese dato. Busca por usuario, nombre, teléfono, ID, dirección Stellar o ID exacto de operación.</Empty>
          ) : (
            <div className="stack">
              {r.users.length > 0 && (
                <Panel title="Personas">
                  <UserTable users={r.users} />
                </Panel>
              )}
              {r.trades.length > 0 && (
                <Panel title="Operaciones">
                  <TradeTable trades={r.trades} />
                </Panel>
              )}
            </div>
          )
        }
      </Loader>
    </>
  );
}
