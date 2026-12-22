// Datos sintéticos para construir y probar la interfaz sin backend.
// Ninguna persona, dirección ni hash es real.
import type { AdminApi, TradeFilter } from './client';
import { ApiError } from './client';
import type {
  ActivityEntry,
  AgentMapPoint,
  AgentReadiness,
  CaseItem,
  Me,
  Network,
  Note,
  TradeDetail,
  TradeSummary,
  TxLink,
  UserDetail,
} from './types';

const OK = { deleted: false, suspended: false, banned: false };
const day = (d: number, h = 12) => new Date(Date.UTC(2026, 10, d, h, 0, 0)).toISOString();
const fakeG = (seed: string) => ('G' + seed.toUpperCase().replace(/[^A-Z2-7]/g, 'A').repeat(10)).slice(0, 56);
const fakeC = (seed: string) => ('C' + seed.toUpperCase().replace(/[^A-Z2-7]/g, 'A').repeat(10)).slice(0, 56);
const fakeHash = (seed: string) => Array.from({ length: 64 }, (_, i) => '0123456789abcdef'[(seed.charCodeAt(i % seed.length) + i) % 16]).join('');

interface MockUser extends UserDetail {
  lat: number | null;
  lng: number | null;
  readiness: Record<Network, AgentReadiness> | null;
}

function readiness(network: Network, kind: 'ready' | 'no_trustline' | 'no_xlm' | 'rpc_down' | 'banned' | 'kyc_expired'): AgentReadiness {
  const base = { network, checkedAt: day(30, 18), xlm: { balance: '12.5', spendable: '10.0', required: '2.1' } };
  const checks = (trust: boolean | null, xlm: boolean | null, kyc = true) => [
    { key: 'micopay', label: 'Cuenta y alta en MicoPay', ok: kind !== 'banned', detail: kind === 'banned' ? 'Cuenta bloqueada' : null },
    { key: 'kyc', label: 'Identidad vigente (nivel 1)', ok: kyc, detail: kyc ? null : 'Sin verificación de identidad vigente; se exige nivel 1' },
    { key: 'profile', label: 'Zona y términos de agente', ok: true, detail: null },
    { key: 'account', label: 'Cuenta activa en la red', ok: xlm === null ? null : true, detail: null },
    { key: 'xlm', label: 'XLM para comisiones', ok: xlm, detail: xlm === false ? 'Tiene 0.8 XLM; necesita 2.1' : null },
    { key: 'trustline', label: 'USDC activado (emisor correcto)', ok: trust, detail: trust === false ? 'No tiene la línea de USDC' : null },
    { key: 'authorized', label: 'Autorizado por el emisor', ok: trust === false ? null : trust, detail: null },
  ];
  switch (kind) {
    case 'ready':
      return { ...base, verdict: 'ready', headline: 'Puede operar', action: null, checks: checks(true, true),
        perFlow: { cashout: { verdict: 'ready', reason: null }, deposit: { verdict: 'ready', reason: null } } };
    case 'no_trustline':
      return { ...base, verdict: 'blocked', headline: 'Solo retiros', action: 'Activar USDC en su wallet', checks: checks(false, true),
        perFlow: { cashout: { verdict: 'ready', reason: 'La app activa USDC al liberar' }, deposit: { verdict: 'blocked', reason: 'Falta activar USDC' } } };
    case 'no_xlm':
      return { ...base, verdict: 'blocked', headline: 'No puede operar', action: 'Agregar XLM a su wallet',
        xlm: { balance: '0.8', spendable: '0.0', required: '2.1' }, checks: checks(true, false),
        perFlow: { cashout: { verdict: 'blocked', reason: 'Faltan XLM' }, deposit: { verdict: 'blocked', reason: 'Faltan XLM' } } };
    case 'banned':
      return { ...base, verdict: 'blocked', headline: 'Cuenta bloqueada', action: null, checks: checks(true, true),
        perFlow: { cashout: { verdict: 'blocked', reason: 'Cuenta bloqueada' }, deposit: { verdict: 'blocked', reason: 'Cuenta bloqueada' } } };
    case 'kyc_expired':
      return { ...base, verdict: 'blocked', headline: 'Identidad sin verificar o vencida', action: null, checks: checks(true, true, false),
        perFlow: { cashout: { verdict: 'blocked', reason: 'Identidad sin verificar o vencida' }, deposit: { verdict: 'blocked', reason: 'Identidad sin verificar o vencida' } } };
    case 'rpc_down':
      return { ...base, verdict: 'unverifiable', headline: 'No verificable', action: null, checkedAt: null,
        xlm: { balance: null, spendable: null, required: '2.1' }, checks: checks(null, null),
        perFlow: { cashout: { verdict: 'unverifiable', reason: 'Stellar no respondió' }, deposit: { verdict: 'unverifiable', reason: 'Stellar no respondió' } } };
  }
}

function user(p: Partial<MockUser> & Pick<MockUser, 'id' | 'username'>): MockUser {
  return {
    displayName: null,
    legalName: null,
    phone: null,
    phoneOnFile: false,
    email: null,
    account: OK,
    providerStatus: 'none',
    kycSummary: 'Didit nivel 1',
    createdAt: day(1),
    stellarAddress: fakeG(p.username),
    provider: { available: null, pausedUntil: null, areaLabel: null, pendingRequirements: [] },
    kyc: { didit: { level: 1, status: 'approved', verifiedAt: day(2) }, etherfuse: { status: null, updatedAt: null },
      verified: true, validUntil: '2027-11-02T00:00:00.000Z', agent: { requiredLevel: 1, meetsLevel: true } },
    tradeCount: { public: 0, testnet: 0 },
    attention: { public: 0, testnet: 0 },
    openDisputes: [],
    lat: null,
    lng: null,
    readiness: null,
    ...p,
  };
}

const agent = (p: Partial<MockUser> & Pick<MockUser, 'id' | 'username'>, area: string, available: boolean, r: Record<Network, AgentReadiness>) =>
  user({ providerStatus: 'active', provider: { available, pausedUntil: null, areaLabel: area, pendingRequirements: [] }, readiness: r, ...p });

const users: MockUser[] = [
  agent({ id: 'u-lupita', username: 'tienda_lupita', displayName: 'Tienda Lupita', legalName: 'Guadalupe Hernández Ruiz', phone: '+52 55 1234 5678', phoneOnFile: true,  createdAt: day(3), lat: 19.419, lng: -99.163,
    provider: { available: false, pausedUntil: '2026-12-08T06:00:00.000Z', areaLabel: 'Roma Norte', pendingRequirements: [] } },
    'Roma Norte', false, { public: readiness('public', 'no_trustline'), testnet: readiness('testnet', 'ready') }),
  agent({ id: 'u-donbeto', username: 'abarrotes_beto', displayName: 'Abarrotes Don Beto', legalName: 'Alberto Juárez Peña', phone: '+52 55 2345 6789', phoneOnFile: true,  lat: 19.392, lng: -99.155 },
    'Narvarte', true, { public: readiness('public', 'ready'), testnet: readiness('testnet', 'ready') }),
  agent({ id: 'u-papeleria', username: 'papeleria_sol', displayName: 'Papelería El Sol', legalName: 'Marisol Ortega Díaz', phoneOnFile: true,  lat: 19.356, lng: -99.162 },
    'Coyoacán', true, { public: readiness('public', 'no_xlm'), testnet: readiness('testnet', 'ready') }),
  agent({ id: 'u-farmacia', username: 'farmacia_luz', displayName: 'Farmacia Luz', legalName: 'Luz María Campos', phone: '+52 55 3456 7890', phoneOnFile: true,  lat: 19.433, lng: -99.133 },
    'Centro', true, { public: readiness('public', 'rpc_down'), testnet: readiness('testnet', 'no_trustline') }),
  agent({ id: 'u-cafe', username: 'cafe_tepoz', displayName: 'Café Tepoz', lat: null, lng: null },
    'Tepoztlán', true, { public: readiness('public', 'ready'), testnet: readiness('testnet', 'ready') }),
  agent({ id: 'u-vencido', username: 'miscelanea_paty', displayName: 'Miscelánea Paty', lat: 19.402, lng: -99.098,
    kyc: { didit: { level: null, status: 'approved', verifiedAt: null }, etherfuse: { status: null, updatedAt: null },
      verified: false, validUntil: null, agent: { requiredLevel: 1, meetsLevel: false } } },
    'Iztacalco', true, { public: readiness('public', 'kyc_expired'), testnet: readiness('testnet', 'kyc_expired') }),
  agent({ id: 'u-baneado', username: 'kiosco_norte', displayName: 'Kiosco Norte', account: { deleted: false, suspended: false, banned: true },
    lat: 19.487, lng: -99.128 }, 'Lindavista', false, { public: readiness('public', 'banned'), testnet: readiness('testnet', 'banned') }),
  user({ id: 'u-ana', username: 'ana_g', legalName: 'Ana García López', phone: '+52 55 4567 8901', phoneOnFile: true, email: 'ana@example.com',  kycSummary: 'Didit nivel 1 · Etherfuse aprobado',
    kyc: { didit: { level: 1, status: 'approved', verifiedAt: day(4) }, etherfuse: { status: 'approved', updatedAt: day(6) },
      verified: true, validUntil: '2027-11-04T00:00:00.000Z', agent: { requiredLevel: 1, meetsLevel: true } },
    openDisputes: [{ id: 'd-1', tradeId: 'tr-1001', network: 'public', reason: 'El agente no entregó el efectivo', openedAt: day(30, 17), role: 'buyer', openedByThisPerson: true }] }),
  user({ id: 'u-mario', username: 'mario.r', kycSummary: 'Sin verificar', kyc: { didit: { level: null, status: null, verifiedAt: null }, etherfuse: { status: null, updatedAt: null },
    verified: false, validUntil: null, agent: { requiredLevel: 1, meetsLevel: false } } }),
  user({ id: 'u-sofi', username: 'sofi_23', phoneOnFile: true,  account: { deleted: false, suspended: true, banned: false } }),
  user({ id: 'u-pend', username: 'tlapaleria_mx', displayName: 'Tlapalería MX', providerStatus: 'pending',
    provider: { available: null, pausedUntil: null, areaLabel: 'Iztapalapa', pendingRequirements: ['Aceptar términos de agente', 'Verificar identidad (Didit)'] } }),
];

const byId = (id: string) => users.find((u) => u.id === id);
const ref = (id: string) => ({ id, username: byId(id)!.username });

type T = Omit<TradeDetail, 'client' | 'agent'> & { clientId: string; agentId: string | null };

const t = (p: Partial<T> & Pick<T, 'id' | 'network' | 'flow' | 'asset' | 'amount' | 'status' | 'clientId' | 'agentId' | 'createdAt'>): T => ({
  chain: { state: null, source: 'unknown', checkedAt: null, matches: null },
  reviewReason: null,
  contractId: p.network ? fakeC(`${p.network}${p.asset}`) : null,
  capabilities: { decline: p.network !== null, reportPaid: p.network === 'public' && p.asset === 'XLM' },
  txs: [],
  txGaps: [],
  cashHandoff: null,
  claim: null,
  paidReport: null,
  refundStartedAt: null,
  refundCause: null,
  timeoutLedger: null,
  ...p,
});

const tx = (kind: TxLink['kind'], hash: string, at: string): TxLink => ({ kind, hash, at, ledger: null, source: 'db' });

const synced = (state: 'Locked' | 'Released' | 'Refunded', at: string) => ({ state, source: 'event' as const, checkedAt: at, matches: true });

const trades: T[] = [
  t({ id: 'tr-1001', network: 'public', flow: 'deposit', asset: 'USDC', amount: '25.00', status: 'locked', clientId: 'u-ana', agentId: 'u-lupita',
    createdAt: day(28), chain: { state: 'Refunded', source: 'rpc', checkedAt: day(30, 18), matches: false }, reviewReason: 'settlement_conflict',
    refundCause: 'unknown', txs: [tx('lock', fakeHash('a1'), day(28))] }),
  t({ id: 'tr-1002', network: 'public', flow: 'cashout', asset: 'XLM', amount: '500.00', status: 'completed', clientId: 'u-mario', agentId: 'u-lupita',
    createdAt: day(27), chain: synced('Released', day(27, 13)), txs: [tx('lock', fakeHash('b1'), day(27)), { ...tx('release', fakeHash('b2'), day(27, 13)), ledger: 55100230, source: 'both' }] }),
  t({ id: 'tr-1003', network: 'public', flow: 'cashout', asset: 'USDC', amount: '40.00', status: 'completed', clientId: 'u-ana', agentId: 'u-lupita',
    createdAt: day(25), chain: synced('Released', day(25, 14)), txs: [tx('lock', fakeHash('c1'), day(25)), tx('release', fakeHash('c2'), day(25, 14))] }),
  t({ id: 'tr-1004', network: 'public', flow: 'deposit', asset: 'USDC', amount: '15.00', status: 'refunded', clientId: 'u-sofi', agentId: 'u-lupita',
    createdAt: day(21), chain: synced('Refunded', day(21, 16)), refundCause: 'decline', txs: [tx('lock', fakeHash('d1'), day(21)), tx('decline', fakeHash('d2'), day(21, 16))] }),
  t({ id: 'tr-1005', network: 'public', flow: 'cashout', asset: 'XLM', amount: '300.00', status: 'revealing', clientId: 'u-mario', agentId: 'u-lupita',
    createdAt: day(30, 9), chain: synced('Locked', day(30, 9)), cashHandoff: { at: day(30, 10) },
    paidReport: { ledger: 55120400, protectedUntilLedger: 55137680 }, timeoutLedger: 55125000,
    txs: [tx('lock', fakeHash('e1'), day(30, 9)), tx('report', fakeHash('e2'), day(30, 10))] }),
  t({ id: 'tr-1006', network: 'public', flow: 'cashout', asset: 'XLM', amount: '120.00', status: 'locked', clientId: 'u-ana', agentId: 'u-donbeto',
    createdAt: day(29), chain: synced('Locked', day(29)), claim: { status: 'open', at: day(29, 15) }, timeoutLedger: 55110000 }),
  t({ id: 'tr-1007', network: 'public', flow: 'deposit', asset: 'XLM', amount: '200.00', status: 'completed', clientId: 'u-mario', agentId: 'u-donbeto',
    createdAt: day(26), chain: synced('Released', day(26, 13)),
    txGaps: [{ kind: 'lock', reason: 'missing' }, { kind: 'release', reason: 'conflict' }] }),
  t({ id: 'tr-1008', network: 'public', flow: 'deposit', asset: 'USDC', amount: '10.00', status: 'pending', clientId: 'u-ana', agentId: 'u-papeleria', createdAt: day(30, 11) }),
  t({ id: 'tr-2001', network: 'testnet', flow: 'cashout', asset: 'USDC', amount: '50.00', status: 'completed', clientId: 'u-ana', agentId: 'u-lupita',
    createdAt: day(5), chain: synced('Released', day(5, 13)), txs: [tx('release', fakeHash('f1'), day(5, 13))] }),
  t({ id: 'tr-2002', network: 'testnet', flow: 'deposit', asset: 'XLM', amount: '100.00', status: 'refunded', clientId: 'u-mario', agentId: 'u-farmacia',
    createdAt: day(4), chain: synced('Refunded', day(4, 20)), refundCause: 'timeout', txs: [tx('refund', fakeHash('g1'), day(4, 20))] }),
  t({ id: 'tr-2003', network: 'testnet', flow: 'cashout', asset: 'XLM', amount: '75.00', status: 'locked', clientId: 'u-sofi', agentId: 'u-donbeto',
    createdAt: day(1), chain: { state: 'Locked', source: 'rpc', checkedAt: day(30, 18), matches: true },
    txs: [{ kind: 'lock', hash: fakeHash('h1'), at: null, ledger: 1204551, source: 'event' }] }),
  t({ id: 'tr-0901', network: null, flow: 'cashout', asset: 'XLM', amount: '60.00', status: 'cancelled', clientId: 'u-mario', agentId: 'u-lupita',
    createdAt: '2026-09-12T15:00:00.000Z' }),
  t({ id: 'tr-0902', network: null, flow: 'deposit', asset: 'XLM', amount: '30.00', status: 'locked', clientId: 'u-ana', agentId: 'u-donbeto',
    createdAt: '2026-09-20T15:00:00.000Z' }),
];

const toSummary = (x: T): TradeSummary => {
  const { clientId, agentId, contractId: _c, capabilities: _cap, txs: _t, txGaps: _g, cashHandoff: _h, claim: _cl, paidReport: _p,
    refundStartedAt: _r, refundCause: _rc, timeoutLedger: _tl, ...rest } = x;
  return { ...rest, client: ref(clientId), agent: agentId ? ref(agentId) : null };
};
const toDetail = (x: T): TradeDetail => {
  const { clientId, agentId, ...rest } = x;
  return { ...rest, client: ref(clientId), agent: agentId ? ref(agentId) : null };
};

const OPEN = new Set(['pending', 'locked', 'revealing']);
const needsAttention = (x: T) => x.chain.matches === false || x.claim?.status === 'open' || x.reviewReason !== null;
const applyFilter = (list: T[], filter: TradeFilter) =>
  filter === 'open' ? list.filter((x) => OPEN.has(x.status)) : filter === 'attention' ? list.filter(needsAttention) : list;

for (const u of users) {
  const mine = trades.filter((x) => x.clientId === u.id || x.agentId === u.id);
  u.tradeCount = {
    public: mine.filter((x) => x.network === 'public').length,
    testnet: mine.filter((x) => x.network === 'testnet').length,
  };
  u.attention = {
    public: mine.filter((x) => x.network === 'public' && needsAttention(x)).length,
    testnet: mine.filter((x) => x.network === 'testnet' && needsAttention(x)).length,
  };
}

const caseBase = { status: 'open' as const, assignee: null, closedReason: null, canClose: true };
const cases: CaseItem[] = [
  { id: 'c-1', kind: 'discrepancy', network: 'public', tradeId: 'tr-1001', user: ref('u-lupita'),
    summary: 'MicoPay dice «en curso» y Stellar dice «devuelto»', since: day(30, 18), ...caseBase, canClose: false },
  { id: 'c-2', kind: 'claim', network: 'public', tradeId: 'tr-1006', user: ref('u-ana'),
    summary: 'El cliente reclama que no recibió el efectivo', since: day(29, 15), ...caseBase,
    status: 'in_progress', assignee: { id: 's-anna', name: 'Anna' } },
  { id: 'c-3', kind: 'cash_report', network: 'public', tradeId: 'tr-1005', user: ref('u-lupita'),
    summary: 'El agente reportó la entrega del efectivo; el reembolso queda aplazado', since: day(30, 10), ...caseBase },
  { id: 'c-4', kind: 'dispute', network: 'testnet', tradeId: 'tr-2003', user: ref('u-sofi'),
    summary: 'Disputa abierta por el cliente', since: day(2), ...caseBase },
];

// Con VITE_MOCK_NETWORK=testnet el modo de prueba se ve como la consola de testnet.
const me: Me = {
  id: 's-eric', name: 'Eric', email: 'operador@example.com', permissions: ['read', 'notes'],
  network: import.meta.env.VITE_MOCK_NETWORK === 'testnet' ? 'testnet' : 'public',
};

const notes: Note[] = [
  { id: 'n-1', userId: 'u-lupita', author: { id: 's-anna', name: 'Anna' }, createdAt: day(29, 17),
    text: 'Pidió ayuda para activar USDC; le mandamos la guía por WhatsApp.' },
  { id: 'n-2', userId: 'u-lupita', author: { id: 's-eric', name: 'Eric' }, createdAt: day(29, 9),
    text: 'Pausó su disponibilidad por vacaciones hasta el 8 de diciembre.' },
];

const activity: ActivityEntry[] = [
  { id: 'a-1', actor: { type: 'staff', name: 'Anna' }, action: 'note.created', entity: { type: 'user', id: 'u-lupita', label: 'tienda_lupita' }, detail: null, at: day(29, 17) },
  { id: 'a-2', actor: { type: 'system', name: 'Conciliación' }, action: 'trade.flagged', entity: { type: 'trade', id: 'tr-1001', label: 'tr-1001' },
    detail: 'MicoPay y Stellar no coinciden', at: day(30, 18) },
  { id: 'a-3', actor: { type: 'staff', name: 'Eric' }, action: 'user.viewed', entity: { type: 'user', id: 'u-lupita', label: 'tienda_lupita' }, detail: null, at: day(30, 19) },
  { id: 'a-4', actor: { type: 'staff', name: 'Eric' }, action: 'search.performed', entity: { type: null, id: null, label: null }, detail: 'Usuario · 1 resultado', at: day(30, 19) },
];

const delay = <V,>(v: V): Promise<V> => new Promise((r) => setTimeout(() => r(structuredClone(v)), 150));
const page = <V,>(items: V[]) => delay({ items, nextCursor: null });
const strip = ({ lat: _a, lng: _b, readiness: _r, ...u }: MockUser): UserDetail => u;
const summary = (u: MockUser) => {
  const { email: _e, provider: _p, kyc: _k, tradeCount: _t, attention: _a, openDisputes: _d, ...rest } = strip(u);
  return rest;
};
const digits = (x: string) => x.replace(/\D/g, '').slice(-10);
const matchUser = (q: string) => (u: MockUser) => {
  const lq = q.toLowerCase();
  return u.id === q || u.stellarAddress === q || u.username.includes(lq) ||
    [u.displayName, u.legalName].some((n) => (n ?? '').toLowerCase().includes(lq)) ||
    (digits(q).length >= 8 && u.phone !== null && digits(u.phone) === digits(q));
};

export const mockApi: AdminApi = {
  me: () => delay(me),
  search: (q) => {
    const s = q.trim();
    return delay({ users: users.filter(matchUser(s)).map(summary), trades: trades.filter((x) => x.id === s).map(toSummary) });
  },
  listUsers: ({ q }) => page((q ? users.filter(matchUser(q.trim())) : users).map(summary)),
  getUser: (id) => {
    const u = byId(id);
    return u ? delay(strip(u)) : Promise.reject(new ApiError(404, 'Usuario no encontrado'));
  },
  listUserTrades: (id, { network, filter }) =>
    page(applyFilter(trades.filter((x) => (x.clientId === id || x.agentId === id) && x.network === network), filter).map(toSummary)),
  listTrades: ({ network, filter }) =>
    page(applyFilter(trades.filter((x) => (network === 'unverified' ? x.network === null : x.network === network)), filter).map(toSummary)),
  getTrade: (id) => {
    const x = trades.find((y) => y.id === id);
    return x ? delay(toDetail(x)) : Promise.reject(new ApiError(404, 'Operación no encontrada'));
  },
  listCases: ({ network, kind, status }) =>
    page(cases.filter((c) => c.network === network && (!kind || c.kind === kind) && (status ? c.status === status : c.status !== 'closed'))),
  takeCase: (id) => {
    const c = cases.find((x) => x.id === id);
    if (!c) return Promise.reject(new ApiError(404, 'Caso no encontrado'));
    if (c.status === 'closed') return Promise.reject(new ApiError(409, 'El caso ya está cerrado'));
    Object.assign(c, { status: 'in_progress', assignee: { id: me.id, name: me.name } });
    logCase(c, 'case.taken', null);
    return delay(c);
  },
  closeCase: (id, reason, note) => {
    const c = cases.find((x) => x.id === id);
    if (!c) return Promise.reject(new ApiError(404, 'Caso no encontrado'));
    if (!c.canClose) return Promise.reject(new ApiError(409, 'MicoPay y Stellar todavía no coinciden'));
    Object.assign(c, { status: 'closed', closedReason: reason });
    logCase(c, 'case.closed', note);
    return delay(c);
  },
  listAgents: ({ network }) =>
    page(users.filter((u) => u.readiness).map((u) => ({ ...agentSummary(u, network) }))),
  agentMap: ({ network }) => delay(users.filter((u) => u.readiness).map((u): AgentMapPoint => ({ ...agentSummary(u, network), lat: u.lat, lng: u.lng }))),
  getReadiness: (userId, network) => {
    const r = byId(userId)?.readiness?.[network];
    return r ? delay(r) : Promise.reject(new ApiError(404, 'No es agente'));
  },
  listNotes: (userId) => delay(notes.filter((n) => n.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
  addNote: (userId, text) => {
    const n: Note = { id: `n-${notes.length + 1}`, userId, author: { id: me.id, name: me.name }, text, createdAt: new Date().toISOString() };
    notes.push(n);
    activity.push({ id: `a-${activity.length + 1}`, actor: { type: 'staff', name: me.name }, action: 'note.created',
      entity: { type: 'user', id: userId, label: byId(userId)?.username ?? userId }, detail: null, at: n.createdAt });
    return delay(n);
  },
  listActivity: ({ userId }) =>
    page(activity.filter((a) => !userId || a.entity.id === userId).sort((a, b) => b.at.localeCompare(a.at))),
};

function logCase(c: CaseItem, action: string, detail: string | null) {
  activity.push({ id: `a-${activity.length + 1}`, actor: { type: 'staff', name: me.name }, action,
    entity: { type: 'case', id: c.id, label: c.tradeId }, detail, at: new Date().toISOString() });
}

function agentSummary(u: MockUser, network: Network) {
  const r = u.readiness![network];
  return { userId: u.id, username: u.username, displayName: u.displayName, areaLabel: u.provider.areaLabel,
    available: u.provider.available, account: u.account, verdict: r.verdict, headline: r.headline };
}
