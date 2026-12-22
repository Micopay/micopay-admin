import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, type TradeDetail, type TradeFilter } from '../api';
import { Dot, Loader, Panel, Segmented, TradeState, TradeTable } from '../components/ui';
import { chainLabel, explorerBase, flowLabel, fmtAgo, fmtAmount, fmtDateTime, networkLabel, short, statusLabel } from '../lib/format';
import { useAsync, useNetwork } from '../lib/hooks';

export function OperationsPage() {
  const network = useNetwork();
  const [filter, setFilter] = useState<TradeFilter>('all');
  const [unverified, setUnverified] = useState(false);
  const scope = unverified ? 'unverified' : network;
  const trades = useAsync(() => api.listTrades({ network: scope, filter }), [scope, filter]);
  // Las antiguas sin red solo existen en mainnet; testnet ni las pide.
  const orphans = useAsync(
    () => (network === 'public' ? api.listTrades({ network: 'unverified', filter: 'all' }) : Promise.resolve(null)),
    [network],
  );
  const orphanCount = orphans.status === 'ok' && orphans.data ? orphans.data.items.length : 0;

  return (
    <>
      <h1 className="title">Operaciones · {unverified ? networkLabel(null) : networkLabel(network)}</h1>
      {orphanCount > 0 && (
        <div className="notice">
          {unverified ? (
            <>
              Estas operaciones no se pudieron asignar a una red. No se consultan contra Stellar.{' '}
              <button className="link" onClick={() => setUnverified(false)}>Volver a {networkLabel(network)}</button>
            </>
          ) : (
            <>
              Hay {orphanCount} operaciones antiguas sin red verificada.{' '}
              <button className="link" onClick={() => setUnverified(true)}>Verlas aparte</button>
            </>
          )}
        </div>
      )}
      <Panel
        title="Todas las operaciones"
        right={
          <Segmented label="Filtro" value={filter} onChange={setFilter}
            options={[{ value: 'all', label: 'Todas' }, { value: 'open', label: 'Abiertas' }, { value: 'attention', label: 'Por atender' }]} />
        }
      >
        <Loader state={trades}>{(p) => <TradeTable trades={p.items} />}</Loader>
      </Panel>
    </>
  );
}

export function OperationPage() {
  const { id = '' } = useParams();
  const trade = useAsync(() => api.getTrade(id), [id]);
  return <Loader state={trade}>{(t) => <Operation trade={t} />}</Loader>;
}

const txLabel = { lock: 'Bloqueo', release: 'Liberación', refund: 'Reembolso', decline: 'Rechazo', report: 'Constancia de efectivo' } as const;
const sourceText = { db: 'registrada por la app', event: 'vista en el evento del contrato', both: 'app y evento del contrato' } as const;
const gapText = {
  missing: 'Sin hash: ninguna fuente lo tiene',
  conflict: 'Sin hash: la app y el contrato no coinciden',
  ambiguous: 'Sin hash: el evento no es claramente de esta operación',
} as const;
const causeText = { decline: 'El agente o cliente la rechazó', timeout: 'Venció el plazo', unknown: 'Causa desconocida' } as const;

function Operation({ trade }: { trade: TradeDetail }) {
  const net = trade.network;
  return (
    <div className="stack">
      <div>
        <p className="eyebrow">{networkLabel(net)} · {trade.asset}</p>
        <h1 className="name">
          {flowLabel[trade.flow]} de {fmtAmount(trade.amount, trade.asset)}
        </h1>
        <p className="muted">
          Cliente <Link to={`/personas/${trade.client.id}`}>@{trade.client.username}</Link>
          {trade.agent && (
            <>
              {' '}· Agente <Link to={`/personas/${trade.agent.id}`}>@{trade.agent.username}</Link>
            </>
          )}{' '}
          · {fmtDateTime(trade.createdAt)}
        </p>
      </div>

      {trade.chain.matches === false && (
        <div className="alert" role="alert">
          <strong>
            MicoPay dice «{statusLabel[trade.status].toLowerCase()}» y Stellar dice «{chainLabel(trade.chain.state)}».
          </strong>
          <span>Quedó marcada para revisión. La consola no cambia el estado: confirma con las personas y deja una nota.</span>
        </div>
      )}

      <div className="answers">
        <div className="answer">
          <div className="k">MicoPay</div>
          <div className="v"><TradeState trade={trade} /></div>
          {trade.refundCause && <div className="d">{causeText[trade.refundCause]}.</div>}
        </div>
        <div className="answer">
          <div className="k">Stellar</div>
          <div className="v">
            <Dot tone={trade.chain.state ? (trade.chain.matches === false ? 'bad' : 'ok') : 'warn'} />
            {trade.chain.state ? chainLabel(trade.chain.state) : 'No verificable'}
          </div>
          <div className="d">
            {trade.chain.source === 'event' ? 'Visto en un evento' : trade.chain.source === 'rpc' ? 'Leído del contrato' : 'Sin historial'} ·{' '}
            {fmtAgo(trade.chain.checkedAt)}
          </div>
        </div>
        <div className="answer">
          <div className="k">Efectivo</div>
          <div className="v">
            <Dot tone={trade.claim?.status === 'open' ? 'bad' : trade.cashHandoff ? 'ok' : 'muted'} />
            {trade.claim?.status === 'open' ? 'Reclamo abierto' : trade.cashHandoff ? 'Entrega reportada' : 'Sin reporte'}
          </div>
          <div className="d">
            {trade.paidReport
              ? `Constancia en Stellar: el reembolso queda aplazado hasta el ledger ${trade.paidReport.protectedUntilLedger}.`
              : trade.capabilities.reportPaid
                ? 'Sin constancia en Stellar.'
                : 'Este contrato no admite constancia.'}
          </div>
        </div>
      </div>

      <Panel title="Movimientos en Stellar">
        {trade.txs.length === 0 && trade.txGaps.length === 0 ? (
          <p className="muted pad">Sin transacciones registradas.</p>
        ) : (
          <table className="table">
            <tbody>
              {trade.txs.map((tx) => (
                <tr key={tx.hash}>
                  <td className="strong">{txLabel[tx.kind]}</td>
                  <td className="mono">
                    {net ? (
                      <a href={`${explorerBase(net)}/tx/${tx.hash}`} target="_blank" rel="noreferrer">{short(tx.hash, 8)} ↗</a>
                    ) : short(tx.hash, 8)}
                  </td>
                  <td className="muted">
                    {tx.at ? fmtDateTime(tx.at) : `ledger ${tx.ledger}`}
                    <small> · {sourceText[tx.source]}</small>
                  </td>
                </tr>
              ))}
              {trade.txGaps.map((g) => (
                <tr key={`gap-${g.kind}`}>
                  <td className="strong">{txLabel[g.kind]}</td>
                  <td colSpan={2}>
                    <span className="status"><Dot tone={g.reason === 'missing' ? 'warn' : 'bad'} />{gapText[g.reason]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <dl className="facts">
          <dt>Operación</dt>
          <dd className="mono">{trade.id}</dd>
          <dt>Contrato</dt>
          <dd className="mono">{trade.contractId ? short(trade.contractId, 8) : 'Sin contrato registrado'}</dd>
          <dt>Funciones</dt>
          <dd>
            {trade.capabilities.decline ? 'rechazo' : 'sin rechazo'} · {trade.capabilities.reportPaid ? 'constancia' : 'sin constancia'}
          </dd>
          <dt>Vence</dt>
          <dd>{trade.timeoutLedger ? `ledger ${trade.timeoutLedger}` : '—'}</dd>
        </dl>
      </Panel>
    </div>
  );
}
