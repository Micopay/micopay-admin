import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { api, type AgentMapPoint, type Verdict } from '../api';
import { Empty, Loader, Panel, Segmented, VerdictBadge } from '../components/ui';
import { networkLabel, verdictLabel } from '../lib/format';
import { useAsync, useNetwork, useWithNetwork } from '../lib/hooks';

const COLORS: Record<Verdict, string> = { ready: '#3F9A6A', blocked: '#C53C0A', unverifiable: '#E8B931' };
// Centro de la CDMX; el mapa se ajusta a los puntos cuando los hay.
const CENTER: [number, number] = [19.41, -99.15];

export function AgentsPage() {
  const [network] = useNetwork();
  const withNet = useWithNetwork();
  const [view, setView] = useState<'map' | 'list'>('map');
  const [only, setOnly] = useState<Verdict | 'all'>('all');
  const points = useAsync(() => api.agentMap({ network }), [network]);

  return (
    <>
      <h1 className="title">Agentes · {networkLabel(network)}</h1>
      <div className="toolbar">
        <Segmented label="Vista" value={view} onChange={setView} options={[{ value: 'map', label: 'Mapa' }, { value: 'list', label: 'Lista' }]} />
        <Segmented
          label="Veredicto"
          value={only}
          onChange={setOnly}
          options={[
            { value: 'all', label: 'Todos' },
            { value: 'ready', label: verdictLabel.ready },
            { value: 'blocked', label: verdictLabel.blocked },
            { value: 'unverifiable', label: verdictLabel.unverifiable },
          ]}
        />
      </div>
      <Loader state={points}>
        {(all) => {
          const list = all.filter((a) => only === 'all' || a.verdict === only);
          const placed = list.filter((a) => a.lat !== null && a.lng !== null);
          const unplaced = list.filter((a) => a.lat === null || a.lng === null);
          return view === 'map' ? (
            <div className="grid-map">
              <div className="map-box">
                <MapContainer center={CENTER} zoom={11} scrollWheelZoom className="map" key={network}>
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {placed.map((a) => (
                    <CircleMarker key={a.userId} center={[a.lat!, a.lng!]} radius={10}
                      pathOptions={{ color: '#1B1A17', weight: 2, fillColor: COLORS[a.verdict], fillOpacity: 1 }}>
                      <Popup>
                        <strong>{a.displayName ?? a.username}</strong>
                        <br />
                        {a.areaLabel ?? 'Sin zona'} · {a.available ? 'Disponible' : 'En pausa'}
                        <br />
                        {a.headline}
                        <br />
                        <Link to={withNet(`/personas/${a.userId}`)}>Ver veredicto y ficha</Link>
                      </Popup>
                    </CircleMarker>
                  ))}
                </MapContainer>
                <div className="legend">
                  {(Object.keys(COLORS) as Verdict[]).map((v) => (
                    <span key={v}><i style={{ background: COLORS[v] }} />{verdictLabel[v]}</span>
                  ))}
                </div>
              </div>
              <Panel title={`Sin ubicación (${unplaced.length})`}>
                {unplaced.length === 0 ? <Empty>Todos tienen ubicación.</Empty> : <AgentList agents={unplaced} />}
              </Panel>
            </div>
          ) : (
            <Panel title={`${list.length} agentes`}>
              {list.length === 0 ? <Empty>Ningún agente con este filtro.</Empty> : <AgentList agents={list} />}
            </Panel>
          );
        }}
      </Loader>
    </>
  );
}

function AgentList({ agents }: { agents: AgentMapPoint[] }) {
  const withNet = useWithNetwork();
  return (
    <table className="table">
      <tbody>
        {agents.map((a) => (
          <tr key={a.userId}>
            <td>
              <Link to={withNet(`/personas/${a.userId}`)} className="strong">{a.displayName ?? `@${a.username}`}</Link>
              <small className="muted"> {a.areaLabel ?? ''}</small>
            </td>
            <td><VerdictBadge verdict={a.verdict} text={a.headline} /></td>
            <td className="muted">{a.account.banned ? 'Bloqueada' : a.available ? 'Disponible' : 'En pausa'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
