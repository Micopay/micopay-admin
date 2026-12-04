import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { AsyncState } from '../lib/hooks';
import type { TradeSummary, Verdict } from '../api';
import { chainLabel, flowLabel, fmtAmount, fmtDate, networkLabel, statusLabel, verdictLabel } from '../lib/format';
import { useWithNetwork } from '../lib/hooks';

export type Tone = 'ok' | 'warn' | 'bad' | 'muted';

export const Dot = ({ tone }: { tone: Tone }) => <span className={`dot dot-${tone}`} aria-hidden="true" />;

export const verdictTone = (v: Verdict): Tone => (v === 'ready' ? 'ok' : v === 'blocked' ? 'bad' : 'warn');

export const VerdictBadge = ({ verdict, text }: { verdict: Verdict; text?: string }) => (
  <span className="status">
    <Dot tone={verdictTone(verdict)} />
    {text ?? verdictLabel[verdict]}
  </span>
);

/** Renderiza cargando / error / contenido. El error dice qué falló y deja reintentar. */
export function Loader<T>({ state, children }: { state: AsyncState<T> & { reload?: () => void }; children: (data: T) => ReactNode }) {
  if (state.status === 'loading') return <p className="muted pad">Cargando…</p>;
  if (state.status === 'error')
    return (
      <div className="error pad" role="alert">
        <strong>No se pudo cargar.</strong> {state.error.message}
        {state.reload && (
          <button className="link" onClick={state.reload}>
            Reintentar
          </button>
        )}
      </div>
    );
  return <>{children(state.data)}</>;
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="muted pad">{children}</p>;

export function Segmented<V extends string>({ value, options, onChange, label }: {
  value: V;
  options: Array<{ value: V; label: string }>;
  onChange: (v: V) => void;
  label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Un solo estado si MicoPay y Stellar coinciden; los dos solo si difieren. */
export function TradeState({ trade }: { trade: TradeSummary }) {
  const { chain } = trade;
  if (chain.matches === false)
    return (
      <span className="status">
        <Dot tone="bad" />
        No coincide
        <small>
          MicoPay: {statusLabel[trade.status].toLowerCase()} · Stellar: {chainLabel(chain.state)}
        </small>
      </span>
    );
  const tone: Tone = trade.status === 'completed' ? 'ok' : ['refunded', 'cancelled', 'expired'].includes(trade.status) ? 'muted' : 'warn';
  return (
    <span className="status">
      <Dot tone={tone} />
      {statusLabel[trade.status]}
      <small>{chain.matches === true ? '· igual en Stellar' : chain.state === null ? '· sin lectura de Stellar' : '· no verificable'}</small>
    </span>
  );
}

export function TradeTable({ trades, perspective }: { trades: TradeSummary[]; perspective?: string }) {
  const withNet = useWithNetwork();
  if (trades.length === 0) return <Empty>No hay operaciones con este filtro.</Empty>;
  return (
    <table className="table">
      <thead>
        <tr>
          <th>Tipo</th>
          <th>Estado</th>
          <th className="num">Monto</th>
          <th>{perspective ? 'Con' : 'Cliente · Agente'}</th>
          <th>Fecha</th>
        </tr>
      </thead>
      <tbody>
        {trades.map((tr) => {
          const other = perspective === tr.client.id ? tr.agent?.username ?? '—' : perspective ? tr.client.username : null;
          return (
            <tr key={tr.id}>
              <td>
                <Link to={withNet(`/operaciones/${tr.id}`)} className="strong">
                  {flowLabel[tr.flow]}
                </Link>
                {tr.network === null && <span className="tag">{networkLabel(null)}</span>}
              </td>
              <td>
                <TradeState trade={tr} />
              </td>
              <td className="num">{fmtAmount(tr.amount, tr.asset)}</td>
              <td>{other ?? `${tr.client.username} · ${tr.agent?.username ?? '—'}`}</td>
              <td className="muted">{fmtDate(tr.createdAt)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export const Panel = ({ title, right, children }: { title: ReactNode; right?: ReactNode; children: ReactNode }) => (
  <section className="panel">
    <header className="panel-h">
      <h2>{title}</h2>
      {right}
    </header>
    {children}
  </section>
);
