import type {
  ActivityEntry,
  AgentMapPoint,
  AgentReadiness,
  AgentSummary,
  CaseItem,
  CaseKind,
  CaseStatus,
  CloseReason,
  Me,
  Network,
  Note,
  Page,
  SearchResult,
  TradeDetail,
  TradeSummary,
  UserDetail,
  UserSummary,
} from './types';

export type TradeFilter = 'all' | 'open' | 'attention';

export interface AdminApi {
  me(): Promise<Me>;
  search(q: string): Promise<SearchResult>;
  listUsers(params: { q?: string; cursor?: string | null }): Promise<Page<UserSummary>>;
  getUser(id: string): Promise<UserDetail>;
  listUserTrades(id: string, params: { network: Network; filter: TradeFilter; cursor?: string | null }): Promise<Page<TradeSummary>>;
  listTrades(params: { network: Network | 'unverified'; filter: TradeFilter; cursor?: string | null }): Promise<Page<TradeSummary>>;
  getTrade(id: string): Promise<TradeDetail>;
  listCases(params: { network: Network; kind?: CaseKind; status?: CaseStatus; cursor?: string | null }): Promise<Page<CaseItem>>;
  takeCase(id: string): Promise<CaseItem>;
  closeCase(id: string, reason: CloseReason, note: string): Promise<CaseItem>;
  listAgents(params: { network: Network; cursor?: string | null }): Promise<Page<AgentSummary>>;
  agentMap(params: { network: Network }): Promise<AgentMapPoint[]>;
  getReadiness(userId: string, network: Network): Promise<AgentReadiness>;
  listNotes(userId: string): Promise<Note[]>;
  addNote(userId: string, text: string): Promise<Note>;
  listActivity(params: { userId?: string; cursor?: string | null }): Promise<Page<ActivityEntry>>;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function qs(params: Record<string, string | null | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/admin${path}`, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) },
    ...init,
  });
  if (!res.ok) {
    let message = `Error ${res.status}`;
    try {
      const body = (await res.json()) as { message?: string };
      if (body.message) message = body.message;
    } catch {
      // cuerpo vacío o no JSON: se conserva el código HTTP
    }
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
}

/** Secciones de la navegación que aún no tienen datos reales (hoy, ninguna). */
export const pendingSections = new Set<string>();

/** Implementación real: el Worker reenvía /api/admin al backend. */
export const httpApi: AdminApi = {
  me: () => request('/me'),
  search: (q) => request(`/search${qs({ q })}`),
  listUsers: ({ q, cursor }) => request(`/users${qs({ q, cursor })}`),
  getUser: (id) => request(`/users/${encodeURIComponent(id)}`),
  listUserTrades: (id, { network, filter, cursor }) =>
    request(`/users/${encodeURIComponent(id)}/trades${qs({ network, filter, cursor })}`),
  listTrades: ({ network, filter, cursor }) => request(`/trades${qs({ network, filter, cursor })}`),
  getTrade: (id) => request(`/trades/${encodeURIComponent(id)}`),
  listCases: ({ network, kind, status, cursor }) => request(`/cases${qs({ network, kind, status, cursor })}`),
  takeCase: (id) => request(`/cases/${encodeURIComponent(id)}/take`, { method: 'POST', body: '{}' }),
  closeCase: (id, reason, note) =>
    request(`/cases/${encodeURIComponent(id)}/close`, { method: 'POST', body: JSON.stringify({ reason, note }) }),
  listAgents: ({ network, cursor }) => request(`/agents${qs({ network, cursor })}`),
  agentMap: ({ network }) => request(`/agents/map${qs({ network })}`),
  getReadiness: (userId, network) => request(`/agents/${encodeURIComponent(userId)}/readiness${qs({ network })}`),
  listNotes: (userId) => request(`/users/${encodeURIComponent(userId)}/notes`),
  addNote: (userId, text) =>
    request(`/users/${encodeURIComponent(userId)}/notes`, { method: 'POST', body: JSON.stringify({ text }) }),
  listActivity: ({ userId, cursor }) => request(`/activity${qs({ userId, cursor })}`),
};
