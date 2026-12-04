import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type CaseItem, type CaseStatus, type CloseReason } from '../api';
import { Dot, Empty, Loader, Panel, Segmented } from '../components/ui';
import { caseLabel, fmtAgo, networkLabel } from '../lib/format';
import { useAsync, useNetwork, useWithNetwork } from '../lib/hooks';

const reasonLabel: Record<CloseReason, string> = {
  resolved_with_person: 'Resuelto con la persona',
  resolved_on_chain: 'Se resolvió en Stellar',
  not_applicable: 'No procede',
};

export function QueuePage() {
  const [network] = useNetwork();
  const [status, setStatus] = useState<CaseStatus>('open');
  const cases = useAsync(() => api.listCases({ network, status }), [network, status]);
  return (
    <>
      <h1 className="title">Por atender · {networkLabel(network)}</h1>
      <p className="muted lead">
        Tomar o cerrar un caso solo cambia el seguimiento de soporte. La operación y los fondos nunca se tocan desde aquí.
      </p>
      <Panel
        title="Casos"
        right={
          <Segmented label="Estado" value={status} onChange={setStatus}
            options={[{ value: 'open', label: 'Sin tomar' }, { value: 'in_progress', label: 'En atención' }, { value: 'closed', label: 'Cerrados' }]} />
        }
      >
        <Loader state={cases}>
          {(p) =>
            p.items.length === 0 ? (
              <Empty>No hay casos en esta pestaña.</Empty>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Qué pasa</th>
                    <th>Persona</th>
                    <th>Desde</th>
                    <th>Seguimiento</th>
                  </tr>
                </thead>
                <tbody>
                  {p.items.map((c) => (
                    <CaseRow key={c.id} item={c} onChange={cases.reload} />
                  ))}
                </tbody>
              </table>
            )
          }
        </Loader>
      </Panel>
    </>
  );
}

function CaseRow({ item: c, onChange }: { item: CaseItem; onChange: () => void }) {
  const withNet = useWithNetwork();
  const [closing, setClosing] = useState(false);
  const [reason, setReason] = useState<CloseReason>('resolved_with_person');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setClosing(false);
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se guardó');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <tr>
        <td>
          <span className="status">
            <Dot tone={c.status === 'closed' ? 'muted' : c.kind === 'cash_report' ? 'warn' : 'bad'} />
            {caseLabel[c.kind]}
          </span>
        </td>
        <td>
          <Link to={withNet(`/operaciones/${c.tradeId}`)}>{c.summary}</Link>
        </td>
        <td>
          <Link to={withNet(`/personas/${c.user.id}`)}>@{c.user.username}</Link>
        </td>
        <td className="muted">{fmtAgo(c.since)}</td>
        <td className="nowrap">
          {c.status === 'closed' ? (
            <span className="muted">{c.closedReason ? reasonLabel[c.closedReason] : 'Cerrado'}</span>
          ) : (
            <>
              {c.assignee ? (
                <span className="muted">Lo atiende {c.assignee.name} </span>
              ) : (
                <button className="btn small" disabled={busy} onClick={() => run(() => api.takeCase(c.id))}>
                  Lo tomo
                </button>
              )}{' '}
              <button className="btn small" disabled={busy || !c.canClose} onClick={() => setClosing((v) => !v)}
                title={c.canClose ? undefined : 'MicoPay y Stellar todavía no coinciden'}>
                Cerrar
              </button>
            </>
          )}
        </td>
      </tr>
      {!c.canClose && c.status !== 'closed' && (
        <tr className="sub">
          <td colSpan={5} className="muted">No se puede cerrar mientras MicoPay y Stellar no coincidan.</td>
        </tr>
      )}
      {closing && (
        <tr className="sub">
          <td colSpan={5}>
            <form className="close-form" onSubmit={(e) => { e.preventDefault(); if (note.trim()) run(() => api.closeCase(c.id, reason, note.trim())); }}>
              <select aria-label="Motivo" value={reason} onChange={(e) => setReason(e.target.value as CloseReason)}>
                {(Object.keys(reasonLabel) as CloseReason[]).map((r) => (
                  <option key={r} value={r}>{reasonLabel[r]}</option>
                ))}
              </select>
              <input aria-label="Qué se hizo" placeholder="Qué se hizo (obligatorio)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
              <button className="btn pri small" disabled={busy || !note.trim()}>Cerrar caso</button>
            </form>
            {error && <p className="error" role="alert">{error}</p>}
          </td>
        </tr>
      )}
      {error && !closing && (
        <tr className="sub">
          <td colSpan={5} className="error" role="alert">{error}</td>
        </tr>
      )}
    </>
  );
}
