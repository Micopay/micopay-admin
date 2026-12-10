import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { api, type Network, type TradeFilter, type UserDetail } from '../api';
import { Dot, Empty, Loader, Panel, Segmented, TradeTable, verdictTone } from '../components/ui';
import { explorerBase, fmtDate, fmtDateTime } from '../lib/format';
import { useAsync, useNetwork } from '../lib/hooks';
import { Copy } from '../components/Copy';
import { accountText, PhoneText, providerText } from './People';

const initials = (name: string) =>
  name.replace('@', '').split(/[\s_.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export function PersonPage() {
  const { id = '' } = useParams();
  const user = useAsync(() => api.getUser(id), [id]);
  return <Loader state={user}>{(u) => <Person user={u} />}</Loader>;
}

function Person({ user }: { user: UserDetail }) {
  const [network] = useNetwork();
  const [filter, setFilter] = useState<TradeFilter>('all');
  const isAgent = user.providerStatus !== 'none';
  const name = user.displayName ?? `@${user.username}`;
  const trades = useAsync(() => api.listUserTrades(user.id, { network, filter }), [user.id, network, filter]);

  return (
    <div className="stack">
      <div className="person">
        <div className="photo" aria-hidden="true">
          {initials(name)}
        </div>
        <div>
          <h1 className="name">{name}</h1>
          <p className="muted">
            {user.legalName && <strong className="ink">{user.legalName} · </strong>}
            @{user.username} · {providerText[user.providerStatus]} desde {fmtDate(user.createdAt)} · {user.tradeCount[network]} operaciones en {network === 'testnet' ? 'testnet' : 'mainnet'}
          </p>
        </div>
        <a className="btn" href={`${explorerBase(network)}/account/${user.stellarAddress}`} target="_blank" rel="noreferrer">
          Ver wallet ↗
        </a>
      </div>

      <AnswerStrip user={user} network={network} />

      <div className="grid-2">
        <Panel
          title="Operaciones"
          right={
            <Segmented
              label="Filtro"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'Todas' },
                { value: 'open', label: 'Abiertas' },
                { value: 'attention', label: 'Por atender' },
              ]}
            />
          }
        >
          <Loader state={trades}>{(p) => <TradeTable trades={p.items} perspective={user.id} />}</Loader>
        </Panel>
        <Notes userId={user.id} />
      </div>

      <Panel title="Detalle de la cuenta">
        <dl className="facts">
          <dt>Nombre real</dt>
          <dd>{user.legalName ?? 'Sin verificar'}</dd>
          <dt>Teléfono</dt>
          <dd>
            <PhoneText phone={user.phone} onFile={user.phoneOnFile} />
            {user.phone && <> <Copy value={user.phone} /></>}
          </dd>
          <dt>Correo</dt>
          <dd>{user.email ?? <span className="muted">No dio</span>}</dd>
          <dt>Wallet</dt>
          <dd>
            <span className="mono break">{user.stellarAddress}</span> <Copy value={user.stellarAddress} />
          </dd>
          <dt>ID</dt>
          <dd>
            <span className="mono">{user.id}</span> <Copy value={user.id} />
          </dd>
          <dt>Didit</dt>
          <dd>
            {user.kyc.didit.level !== null ? `Nivel ${user.kyc.didit.level} · ${user.kyc.didit.status} · ${fmtDate(user.kyc.didit.verifiedAt)}` : 'Sin verificar'}
          </dd>
          <dt>Etherfuse</dt>
          <dd>{user.kyc.etherfuse.status ? `${user.kyc.etherfuse.status} · ${fmtDate(user.kyc.etherfuse.updatedAt)}` : 'Sin verificar'}</dd>
          {isAgent && (
            <>
              <dt>Zona</dt>
              <dd>{user.provider.areaLabel ?? '—'}</dd>
              <dt>Disponibilidad</dt>
              <dd>
                {user.provider.available === null ? '—' : user.provider.available ? 'Disponible' : 'En pausa'}
                {user.provider.pausedUntil && ` hasta el ${fmtDate(user.provider.pausedUntil)}`}
              </dd>
            </>
          )}
        </dl>
      </Panel>
    </div>
  );
}

/** Las tres preguntas que soporte se hace primero. */
function AnswerStrip({ user, network }: { user: UserDetail; network: Network }) {
  const isAgent = user.providerStatus === 'active';
  const readiness = useAsync(
    () => (isAgent ? api.getReadiness(user.id, network) : Promise.resolve(null)),
    [user.id, network, isAgent],
  );
  const acc = accountText(user.account);
  const attention = user.attention[network];

  let canOperate;
  if (user.providerStatus === 'pending') {
    canOperate = (
      <Answer label="¿Puede operar?" tone="warn" value="Alta pendiente" detail={`Falta: ${user.provider.pendingRequirements.join(', ')}.`} />
    );
  } else if (!isAgent) {
    canOperate = (
      <Answer label="¿Puede operar?" tone={acc.tone === 'ok' ? 'ok' : 'bad'} value={acc.tone === 'ok' ? 'Sí, como cliente' : 'No'}
        detail={acc.tone === 'ok' ? null : `${acc.text}.`} />
    );
  } else if (readiness.status === 'loading') {
    canOperate = <Answer label="¿Puede operar?" tone="muted" value="Revisando…" detail={null} />;
  } else if (readiness.status === 'error' || !readiness.data) {
    canOperate = <Answer label="¿Puede operar?" tone="warn" value="No verificable" detail="No se pudo leer su estado." />;
  } else {
    const r = readiness.data;
    const blocked = Object.entries(r.perFlow).find(([, f]) => f.verdict !== 'ready');
    canOperate = (
      <Answer label="¿Puede operar?" tone={verdictTone(r.verdict)} value={r.headline}
        detail={r.action ? `Qué debe hacer: ${r.action}.` : blocked?.[1].reason ?? null} />
    );
  }

  const accountDetail = [
    user.kyc.didit.level !== null || user.kyc.etherfuse.status ? 'Identidad verificada.' : 'Identidad sin verificar.',
    user.provider.pausedUntil ? `Pausó su disponibilidad hasta el ${fmtDate(user.provider.pausedUntil)}.` : null,
  ].filter(Boolean).join(' ');

  return (
    <div className="answers">
      {canOperate}
      <Answer label="Cuenta" tone={acc.tone} value={acc.text} detail={accountDetail} />
      <Answer label="Por atender" tone={attention > 0 ? 'bad' : 'ok'} value={attention > 0 ? `${attention} operación${attention > 1 ? 'es' : ''}` : 'Nada'}
        detail={attention > 0 ? 'Filtra «Por atender» para verlas.' : null} />
    </div>
  );
}

function Answer({ label, value, detail, tone }: { label: string; value: string; detail: string | null; tone: 'ok' | 'warn' | 'bad' | 'muted' }) {
  return (
    <div className="answer">
      <div className="k">{label}</div>
      <div className="v">
        <Dot tone={tone} />
        {value}
      </div>
      {detail && <div className="d">{detail}</div>}
    </div>
  );
}

function Notes({ userId }: { userId: string }) {
  const notes = useAsync(() => api.listNotes(userId), [userId]);
  const activity = useAsync(() => api.listActivity({ userId }), [userId]);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await api.addNote(userId, text.trim());
      setText('');
      notes.reload();
      activity.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se guardó la nota');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel title="Notas y actividad">
      <form className="note-form" onSubmit={submit}>
        <textarea aria-label="Nota para el equipo" placeholder="Escribe una nota para el equipo…" value={text}
          onChange={(e) => setText(e.target.value)} rows={2} maxLength={2000} />
        <button className="btn pri" disabled={saving || !text.trim()}>
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
      </form>
      {error && <p className="error pad" role="alert">{error}</p>}
      <Loader state={notes}>
        {(list) =>
          list.length === 0 ? (
            <Empty>Sin notas todavía.</Empty>
          ) : (
            <ul className="notes">
              {list.map((n) => (
                <li key={n.id}>
                  {n.text}
                  <small>
                    {n.author.name} · {fmtDateTime(n.createdAt)}
                  </small>
                </li>
              ))}
            </ul>
          )
        }
      </Loader>
    </Panel>
  );
}
