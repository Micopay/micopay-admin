import { Link } from 'react-router-dom';
import { api, type ActivityEntry } from '../api';
import { Empty, Loader, Panel } from '../components/ui';
import { fmtDateTime } from '../lib/format';
import { useAsync, useWithNetwork } from '../lib/hooks';

const actionText: Record<string, string> = {
  'note.created': 'dejó una nota en',
  'user.viewed': 'abrió la ficha de',
  'trade.flagged': 'marcó para revisión',
  'search.performed': 'buscó',
  'case.taken': 'tomó el caso de',
  'case.closed': 'cerró el caso de',
  'staff.linked': 'entró por primera vez a la consola',
  'trade.viewed': 'abrió la operación',
  'agents.viewed': 'abrió la lista de agentes',
  'agents.map_viewed': 'abrió el mapa de agentes',
};

export function ActivityPage() {
  const entries = useAsync(() => api.listActivity({}), []);
  return (
    <>
      <h1 className="title">Actividad</h1>
      <Panel title="Lo que hizo el equipo y el sistema">
        <Loader state={entries}>
          {(p) => (p.items.length === 0 ? <Empty>Sin actividad.</Empty> : <ActivityList items={p.items} />)}
        </Loader>
      </Panel>
    </>
  );
}

function ActivityList({ items }: { items: ActivityEntry[] }) {
  const withNet = useWithNetwork();
  const href = (e: ActivityEntry) =>
    e.entity.type === 'user' ? `/personas/${e.entity.id}` : e.entity.type === 'trade' || e.entity.type === 'case' ? `/operaciones/${e.entity.label}` : null;
  return (
    <ul className="notes">
      {items.map((e) => {
        const to = href(e);
        return (
          <li key={e.id}>
            <strong>{e.actor.name}</strong> {e.actor.type === 'system' && <span className="tag">sistema</span>}{' '}
            {actionText[e.action] ?? e.action}{' '}
            {to && e.entity.label ? <Link to={withNet(to)}>{e.entity.label}</Link> : null}
            {e.detail && <span className="muted"> · {e.detail}</span>}
            <small>{fmtDateTime(e.at)}</small>
          </li>
        );
      })}
    </ul>
  );
}
